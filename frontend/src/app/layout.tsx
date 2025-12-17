import type { Metadata } from 'next'
import './globals.css'
import { AuthProvider } from '@/lib/context'

export const metadata: Metadata = {
  title: 'Flash Card Game',
  description: 'Learn vocabulary through interactive flashcard games',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="bg-gray-50">
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  )
}
