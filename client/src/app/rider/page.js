import RolePlaceholder from '@/components/RolePlaceholder';

export default function RiderPlaceholderPage() {
  return (
    <RolePlaceholder
      expectedRole="rider"
      title="Rider Dashboard"
      description="View assigned deliveries, pickup addresses, and mark orders as delivered."
      plannedFeatures={[
        'Toggle online/offline availability for delivery assignments',
        'View active pickup and drop-off addresses',
        'Update delivery status to out_for_delivery and delivered',
      ]}
    />
  );
}
