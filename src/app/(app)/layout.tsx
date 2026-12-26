import { ChatProvider } from "@/components/chat";
import { LibraryProvider } from "@/components/library";
import { Shell } from "@/components/shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <LibraryProvider>
      <ChatProvider>
        <Shell>{children}</Shell>
      </ChatProvider>
    </LibraryProvider>
  );
}
