import type { Metadata } from "next";
import { Title, Text, Stack } from "@mantine/core";

export const metadata: Metadata = { title: "Admin Dashboard" };

export default function AdminDashboardPage() {
  return (
    <Stack p="xl">
      <Title order={1}>Ledger Admin</Title>
      <Text c="dimmed">Backoffice portal for user and category management.</Text>
    </Stack>
  );
}
