'use client';

import React from 'react';
import ProfilesView from '@/appui/components/ProfilesView';

export default function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params);
  return (
    <div className="space-y-6">
      <ProfilesView initialCustomerId={id} />
    </div>
  );
}
