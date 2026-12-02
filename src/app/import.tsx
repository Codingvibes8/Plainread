import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { startTransition, useActionState, useState } from 'react';
import { Platform, TextInput, View } from 'react-native';
import { apiJson, apiUrl, NETWORK_ERROR } from '@/client/api';
import { getAnonId } from '@/client/anon-id';
import { Button, Card, H1, H2, Live, Screen, T } from '@/components/ui';
import { MAX_FILE_BYTES, MAX_WORDS, MESSAGES, countWords } from '@/lib/document';
import { SITE } from '@/lib/site-constants';

type FormState = { error: string | null; status: string | null };
const idle: FormState = { error: null, status: null };
type Created = { id: string; title: string; wordCount: number };

const inputClass =
  'min-h-target rounded-lg border-2 border-line bg-card px-3 py-2 font-ui text-base text-ink';

function open(id: string) {
  router.push({ pathname: '/read/[id]', params: { id } });
}

export default function Import() {
  return (
    <Screen>
      <H1>Import text</H1>
      <T className="mb-2">Choose one way to bring in text. Up to {MAX_WORDS.toLocaleString('en-GB')} words.</T>
      <T className="mb-6 text-sm text-muted">{SITE.privacyShort}</T>
      <View className="gap-6">
        <PasteForm />
        <UrlForm />
        <FileForm />
      </View>
    </Screen>
  );
}

function PasteForm() {
  const [text, setText] = useState('');
  const [state, submit, pending] = useActionState<FormState, string>(async (_prev, value) => {
    const words = countWords(value);
    if (!words) return { error: MESSAGES.empty, status: null };
    if (words > MAX_WORDS) return { error: MESSAGES.tooLong(words), status: null };
    const res = await apiJson<Created>('/api/documents', { body: { text: value } });
    if (!res.ok) return { error: res.error, status: null };
    open(res.data.id);
    return { error: null, status: 'Saved. Opening the reader.' };
  }, idle);

  return (
    <Card>
      <H2 className="mt-0">Paste text</H2>
      <T nativeID="paste-label" className="mb-2">
        Text to read
      </T>
      <TextInput
        aria-labelledby="paste-label"
        accessibilityLabel="Text to read"
        multiline
        value={text}
        onChangeText={setText}
        placeholder="Paste or type here"
        placeholderTextColor="#5F6B78"
        textAlignVertical="top"
        className={`${inputClass} h-48`}
      />
      <T className="mt-1 text-sm text-muted">{countWords(text).toLocaleString('en-GB')} words</T>
      <Button
        className="mt-3 self-start"
        variant="primary"
        label={pending ? 'Saving…' : 'Read this text'}
        disabled={pending}
        onPress={() => startTransition(() => submit(text))}
      />
      <Live message={state.error} tone="error" />
      <Live message={pending ? 'Saving your text.' : state.status} />
    </Card>
  );
}

function UrlForm() {
  const [url, setUrl] = useState('');
  const [state, submit, pending] = useActionState<FormState, string>(async (_prev, value) => {
    const trimmed = value.trim();
    if (!trimmed) return { error: 'Enter a web address and try again.', status: null };
    const full = /^[a-z]+:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const res = await apiJson<Created>('/api/import/url', { body: { url: full } });
    if (!res.ok) return { error: res.error, status: null };
    open(res.data.id);
    return { error: null, status: 'Page imported. Opening the reader.' };
  }, idle);

  return (
    <Card>
      <H2 className="mt-0">Open a web page</H2>
      <T nativeID="url-label" className="mb-2">
        Web address
      </T>
      <TextInput
        aria-labelledby="url-label"
        accessibilityLabel="Web address"
        value={url}
        onChangeText={setUrl}
        placeholder="https://"
        placeholderTextColor="#5F6B78"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        inputMode="url"
        onSubmitEditing={() => startTransition(() => submit(url))}
        className={inputClass}
      />
      <T className="mt-1 text-sm text-muted">Plainread keeps the main article text and leaves out menus and adverts.</T>
      <Button
        className="mt-3 self-start"
        variant="primary"
        label={pending ? 'Opening…' : 'Open this page'}
        disabled={pending}
        onPress={() => startTransition(() => submit(url))}
      />
      <Live message={state.error} tone="error" />
      <Live message={pending ? 'Fetching the page. This can take up to 10 seconds.' : state.status} />
    </Card>
  );
}

function FileForm() {
  const [state, submit, pending] = useActionState<FormState, DocumentPicker.DocumentPickerAsset>(async (_prev, asset) => {
    const lower = asset.name.toLowerCase();
    if (!lower.endsWith('.txt') && !lower.endsWith('.docx')) {
      return { error: 'Plainread can open .txt and .docx files. Choose one of those and try again.', status: null };
    }
    if ((asset.size ?? 0) > MAX_FILE_BYTES) {
      return { error: 'This file is larger than 2 MB. Try a smaller file, or copy the part you need and paste it.', status: null };
    }
    const form = new FormData();
    if (Platform.OS === 'web' && asset.file) {
      form.append('file', asset.file, asset.name);
    } else {
      // React Native's FormData accepts a { uri, name, type } file descriptor.
      form.append('file', { uri: asset.uri, name: asset.name, type: asset.mimeType ?? 'application/octet-stream' } as unknown as Blob);
    }
    try {
      const res = await fetch(apiUrl('/api/import/file'), {
        method: 'POST',
        headers: { 'x-plainread-anon': await getAnonId() },
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as Partial<Created> & { error?: string };
      if (!res.ok || !data.id) return { error: data.error ?? 'Plainread could not open this file. Try again.', status: null };
      open(data.id);
      return { error: null, status: 'File imported. Opening the reader.' };
    } catch {
      return { error: NETWORK_ERROR, status: null };
    }
  }, idle);

  const pick = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    const asset = result.canceled ? null : result.assets[0];
    if (asset) startTransition(() => submit(asset));
  };

  return (
    <Card>
      <H2 className="mt-0">Upload a file</H2>
      <T className="mb-3">A .txt or .docx file, up to 2 MB.</T>
      <Button className="self-start" variant="primary" label={pending ? 'Opening…' : 'Choose a file'} disabled={pending} onPress={pick} />
      <Live message={state.error} tone="error" />
      <Live message={pending ? 'Reading your file.' : state.status} />
    </Card>
  );
}
