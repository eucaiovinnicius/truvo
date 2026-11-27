'use client';

import React from 'react';
import RadarsView from '@/appui/components/RadarsView';

export default function RadarDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params);
  return (
    <div className="space-y-6">
      <RadarsView initialRadarId={id} initialScreen="detail" />
    </div>
  );
}
