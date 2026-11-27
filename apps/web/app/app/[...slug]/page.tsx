'use client';

import React from 'react';
import { FeatureUnavailableState } from '@/appui/components/ScreenStates';

export default function CatchAllAppPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = React.use(params);
  const path = slug?.join('/') ?? '';
  return (
    <FeatureUnavailableState
      featureName={`Módulo /app/${path}`}
      description="Esta funcionalidade não está disponível no MVP do Truvo."
    />
  );
}
