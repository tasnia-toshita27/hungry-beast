import RolePlaceholder from '@/components/RolePlaceholder';

export default function AdminPlaceholderPage() {
  return (
    <RolePlaceholder
      expectedRole="admin"
      title="Admin Dashboard"
      description="Platform-wide oversight for users, restaurants, promo campaigns, and orders."
      plannedFeatures={[
        'Approve and manage partner restaurants and rider accounts',
        'Create, edit, and deactivate promo offers',
        'Monitor live orders, payment logs, and platform metrics',
      ]}
    />
  );
}
