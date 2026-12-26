import { Stack } from "expo-router";

export default function AsteroidsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={{ title: "Asteroides" }} />
      <Stack.Screen name="campaign" options={{ title: "Asteroides — Campaña" }} />
    </Stack>
  );
}
