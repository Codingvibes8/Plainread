import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { apiJson } from '@/client/api';
import { useProfile } from '@/client/profile-context';
import { useSimplify } from '@/client/use-simplify';
import { useSpeech } from '@/client/use-speech';
import { ReadingParagraph, ReadingSurface } from '@/components/ReadingText';
import { ReadingRuler } from '@/components/ReadingRuler';
import { SettingsEditor } from '@/components/SettingsEditor';
import { Button, Card, H1, LinkButton, Live, Screen, T } from '@/components/ui';
import { VERSION_LABELS, bodyIndices, type Level, type ReadDocument, type Version } from '@/lib/document';
import { SITE } from '@/lib/site-constants';

type Item = {
  key: string;
  text: string;
  heading?: 1 | 2 | 3;
  bullet?: string;
  /** Source block index when this item can toggle between original and simplified. */
  toggleable?: number;
  simplified?: boolean;
};

const VERSIONS: Version[] = ['original', 'lighter', 'simpler', 'summary'];

export default function Reader() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, update } = useProfile();
  const [doc, setDoc] = useState<ReadDocument | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [version, setVersion] = useState<Version>('original');
  const [showOriginal, setShowOriginal] = useState<Set<number>>(new Set());
  const [panelOpen, setPanelOpen] = useState(false);
  const { byLevel, quota, request } = useSimplify(doc?.id);

  useEffect(() => {
    let alive = true;
    setDoc(null);
    setLoadError(null);
    apiJson<ReadDocument>(`/api/documents/${encodeURIComponent(id ?? '')}`).then((r) => {
      if (!alive) return;
      if (r.ok) setDoc(r.data);
      else setLoadError(r.error);
    });
    return () => {
      alive = false;
    };
  }, [id]);

  const level: Level | null = version === 'original' ? null : version;
  const sim = level ? byLevel[level] : undefined;
  const aiShown = !!level && sim?.status !== 'error' && Object.keys(sim?.parts ?? {}).length > 0;

  const items: Item[] = useMemo(() => {
    if (!doc) return [];
    if (level === 'summary' && sim && sim.status !== 'error' && Object.keys(sim.parts).length) {
      return Object.entries(sim.parts)
        .sort((a, b) => Number(a[0]) - Number(b[0]))
        .map(([k, t], n) => ({ key: `s${k}`, text: t, bullet: `${n + 1}.` }));
    }
    let listNo = 0;
    return doc.blocks.map((b, i) => {
      if (b.type === 'h') return { key: `b${i}`, text: b.text, heading: b.level ?? 2 };
      const bullet = b.type === 'li' ? '•' : undefined;
      listNo = b.type === 'li' ? listNo + 1 : 0;
      const simplified = level && level !== 'summary' && sim?.status !== 'error' ? sim?.parts[i] : undefined;
      if (simplified && !showOriginal.has(i)) return { key: `b${i}`, text: simplified, bullet, toggleable: i, simplified: true };
      return { key: `b${i}`, text: b.text, bullet, toggleable: simplified ? i : undefined, simplified: false };
    });
  }, [doc, level, sim, showOriginal]);

  const speech = useSpeech(
    items.map((it) => it.text),
    profile.ttsRate,
  );

  const chooseVersion = (v: Version) => {
    setVersion(v);
    setShowOriginal(new Set());
    if (v !== 'original') void request(v);
  };

  if (!doc) {
    return (
      <Screen>
        {loadError ? (
          <>
            <H1>This document is not available</H1>
            <Live message={loadError} tone="error" />
            <LinkButton href="/import" label="Import text" variant="primary" />
          </>
        ) : (
          <Live message="Opening your document." />
        )}
      </Screen>
    );
  }

  const bodyCount = bodyIndices(doc.blocks).length;
  const received = Object.keys(sim?.parts ?? {}).length;
  const progress =
    sim?.status === 'loading'
      ? level === 'summary'
        ? `Writing key points… ${received} so far.`
        : `Simplifying… ${received} of ${bodyCount} paragraphs done.`
      : sim?.status === 'done'
        ? `${VERSION_LABELS[version]} version ready.`
        : null;

  return (
    <>
      <Screen wide>
        <H1>{doc.title}</H1>
        {doc.sourceUrl ? <T className="mb-3 text-sm text-muted">From {new URL(doc.sourceUrl).hostname}</T> : null}

        {/* Tools */}
        <View role="toolbar" aria-label="Reading tools" className="mb-3 flex-row flex-wrap gap-2">
          {speech.status === 'idle' ? (
            <Button label="Listen" onPress={() => void speech.listen()} />
          ) : speech.status === 'playing' ? (
            <Button label="Pause" onPress={() => void speech.pause()} />
          ) : (
            <Button label="Resume" onPress={() => void speech.resume()} />
          )}
          {speech.status !== 'idle' ? <Button label="Stop" onPress={() => void speech.stop()} /> : null}
          <Button label="Reading ruler" pressed={profile.ruler} onPress={() => update({ ruler: !profile.ruler })} />
          <Pressable
            role="button"
            aria-expanded={panelOpen}
            aria-controls="display-panel"
            accessibilityState={{ expanded: panelOpen }}
            onPress={() => setPanelOpen((o) => !o)}
            className={`min-h-target justify-center rounded-lg border-2 px-4 py-2 ${panelOpen ? 'border-accent bg-accent' : 'border-line bg-card'}`}
          >
            <Text className={`font-ui-medium text-base ${panelOpen ? 'text-accent-ink' : 'text-ink'}`}>
              {panelOpen ? 'Hide display settings' : 'Display settings'}
            </Text>
          </Pressable>
        </View>
        <Live
          message={
            speech.status === 'playing'
              ? `Reading paragraph ${(speech.para ?? 0) + 1} of ${items.length}.`
              : speech.status === 'paused'
                ? 'Paused.'
                : null
          }
        />

        {panelOpen ? (
          <Card className="mb-4">
            <View nativeID="display-panel" aria-label="Display settings">
              <SettingsEditor profile={profile} onChange={update} />
              <Button className="mt-4 self-start" label="Close display settings" onPress={() => setPanelOpen(false)} />
            </View>
          </Card>
        ) : null}

        {/* Version switcher */}
        <View role="group" aria-label="Version" className="mb-2 flex-row flex-wrap gap-2">
          {VERSIONS.map((v) => (
            <Button key={v} label={VERSION_LABELS[v]} pressed={version === v} onPress={() => chooseVersion(v)} />
          ))}
        </View>
        {quota ? (
          <T className="mb-2 text-sm text-muted">
            {quota.aiAvailable
              ? `${quota.remaining} of ${quota.limit} free simplifications left today. Versions you have already made are free to open again.`
              : 'AI simplification is not set up on this server. You can still read the original.'}
          </T>
        ) : null}

        <Live message={progress} />
        {sim?.status === 'error' ? (
          <View className="mb-3">
            <Live message={sim.error} tone="error" />
            {level ? <Button className="self-start" label="Try again" onPress={() => void request(level)} /> : null}
          </View>
        ) : null}

        {aiShown ? (
          <View role="note" className="mb-4 rounded-lg border-2 border-accent bg-card p-3">
            <T className="font-ui-medium">{SITE.aiNotice}</T>
          </View>
        ) : null}

        <ReadingSurface profile={profile} label={aiShown ? `${VERSION_LABELS[version]} version, simplified by AI` : 'Original text'}>
          <View role={level === 'summary' && aiShown ? 'list' : undefined}>
            {items.map((it, n) => (
              <View key={it.key} role={level === 'summary' && aiShown ? 'listitem' : undefined}>
                <ReadingParagraph
                  text={it.text}
                  profile={profile}
                  heading={it.heading}
                  bullet={it.bullet}
                  active={speech.para === n}
                  highlightWord={speech.para === n ? speech.word : null}
                />
                {it.toggleable !== undefined ? (
                  <Pressable
                    role="button"
                    onPress={() =>
                      setShowOriginal((s) => {
                        const next = new Set(s);
                        if (next.has(it.toggleable!)) next.delete(it.toggleable!);
                        else next.add(it.toggleable!);
                        return next;
                      })
                    }
                    className="-mt-2 mb-3 min-h-target self-start justify-center"
                  >
                    <Text className="font-ui-medium text-sm text-accent underline">
                      {it.simplified ? 'Show original' : 'Show simplified'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        </ReadingSurface>
      </Screen>
      {profile.ruler ? <ReadingRuler profile={profile} /> : null}
    </>
  );
}
