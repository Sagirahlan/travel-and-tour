import { Compass } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import React from 'react';

import { EmptyState, PageHeader, Screen } from '@/src/components/ui';
import { TAB_BAR_SPACE } from '@/src/theme';

export function PlaceholderScreen({
  title,
  message,
  back,
}: {
  title: string;
  message: string;
  back?: boolean;
}) {
  const router = useRouter();
  return (
    <Screen bottomSpace={back ? 28 : TAB_BAR_SPACE}>
      {back ? (
        <PageHeader title={title} subtitle="Workspace" onBack={() => router.back()} />
      ) : (
        <PageHeader title={title} subtitle="Workspace" />
      )}
      <EmptyState
        icon={Compass}
        title="Being prepared"
        message={message}
        actionLabel={back ? 'Go back' : undefined}
        onAction={back ? () => router.back() : undefined}
      />
    </Screen>
  );
}
