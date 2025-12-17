'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/lib/context'

export default function Home() {
  const { user, isLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && user) {
      router.push('/dashboard')
    }
  }, [user, isLoading, router])

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="max-w-2xl mx-auto text-center">
        <h1 className="text-5xl font-bold text-blue-600 mb-4">
          Flash Cards
        </h1>
        <p className="text-xl text-gray-600 mb-8">
          Learn vocabulary through interactive flashcard games
        </p>
        
        <div className="space-y-4">
          <Link
            href="/auth/login"
            className="inline-block px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition mr-4 font-semibold"
          >
            Login
          </Link>
          <Link
            href="/auth/register"
            className="inline-block px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-semibold"
          >
            Register
          </Link>
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-6 bg-white rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-2">Definition Mode</h2>
            <p className="text-gray-600">Guess words from their definitions</p>
          </div>
          <div className="p-6 bg-white rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-2">Word Mode</h2>
            <p className="text-gray-600">Guess definitions from words</p>
          </div>
          <div className="p-6 bg-white rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-2">Spelling Mode</h2>
            <p className="text-gray-600">Practice spelling with hints</p>
          </div>
        </div>
      </div>
    </div>
  )
}
