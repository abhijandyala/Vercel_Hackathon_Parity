// Minimal root layout so the verifier API builds on its own. Person 1's app layout replaces this.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
