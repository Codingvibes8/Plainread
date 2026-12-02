import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { apiJson } from '@/client/api';
import { useProfile } from '@/client/profile-context';
import { ReadingParagraph, ReadingSurface } from '@/components/ReadingText';
import { H1, Live, Screen } from '@/components/ui';
import type { ReadDocument } from '@/lib/document';

export default function Read() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useProfile();
  const [doc, setDoc] = useState<ReadDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    apiJson<ReadDocument>(`/api/documents/${encodeURIComponent(id)}`).then((r) => (r.ok ? setDoc(r.data) : setError(r.error)));
  }, [id]);
  return (
    <Screen wide>
      <Live message={error} tone="error" />
      {doc ? (
        <>
          <H1>{doc.title}</H1>
          <ReadingSurface profile={profile}>
            {doc.blocks.map((b, i) => (
              <ReadingParagraph key={i} text={b.text} profile={profile} heading={b.type === 'h' ? b.level ?? 2 : undefined} bullet={b.type === 'li' ? '•' : undefined} />
            ))}
          </ReadingSurface>
        </>
      ) : null}
    </Screen>
  );
}
