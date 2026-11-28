import RolePlaceholder from '@/components/RolePlaceholder';

export default function OwnerPlaceholderPage() {
  return (
    <RolePlaceholder
      expectedRole="restaurant_owner"
      title="Restaurant Owner Dashboard"
      description="Manage your kitchen menu, pricing, item availability, and incoming orders."
      plannedFeatures={[
        'Add, edit, and toggle availability for food items',
        'Accept incoming customer orders and update kitchen status',
        'View customer ratings and daily sales summaries',
      ]}
    />
  );
}
