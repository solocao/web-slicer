"use client";

import { AppProvider } from "@/context/AppContext";
import StudioShell from "@/components/StudioShell";

export default function Home() {
  return (
    <AppProvider>
      <StudioShell />
    </AppProvider>
  );
}
