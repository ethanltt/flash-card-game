'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/context'
import { api } from '@/lib/api'

export default function ImportPage() {
  const router = useRouter()
  const { user } = useAuth()
  const [sheetUrl, setSheetUrl] = useState('')
  const [vocabName, setVocabName] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  // Redirect if not authenticated
  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="max-w-2xl mx-auto">
          <p className="text-center text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess(false)
    setIsLoading(true)

    try {
      const response = await api.post('/import/google-sheets', {
        sheet_url: sheetUrl,
        vocab_name: vocabName,
      })

      setSuccess(true)
      setSheetUrl('')
      setVocabName('')
      
      // Redirect to dashboard after 2 seconds
      setTimeout(() => {
        router.push('/dashboard')
      }, 2000)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to import vocabulary')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Import Vocabulary</h1>
        
        <div className="bg-white rounded-lg shadow p-8">
          <h2 className="text-xl font-semibold mb-6">From Google Sheets</h2>
          
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700">{error}</p>
            </div>
          )}

          {success && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-700">✓ Successfully imported vocabulary! Redirecting...</p>
            </div>
          )}
          
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Google Sheets URL
              </label>
              <input
                type="url"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="https://docs.google.com/spreadsheets/d/..."
                required
                disabled={isLoading}
              />
              <p className="mt-2 text-sm text-gray-600">
                Make sure the sheet is publicly accessible (share with "Anyone with the link")
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Set Name
              </label>
              <input
                type="text"
                value={vocabName}
                onChange={(e) => setVocabName(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="e.g., Spanish Vocabulary"
                required
                disabled={isLoading}
              />
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold mb-2">Expected Format</h3>
              <p className="text-sm text-gray-700 mb-2">
                Your sheet should have two columns:
              </p>
              <ul className="text-sm text-gray-700 list-disc list-inside">
                <li><strong>Word</strong> - The vocabulary word</li>
                <li><strong>Definition</strong> - The meaning/translation</li>
              </ul>
              <p className="text-sm text-gray-600 mt-2">
                Alternative column names like "Meaning" or "Translation" also work.
              </p>
            </div>

            <button
              type="submit"
              disabled={isLoading || !sheetUrl || !vocabName}
              className="w-full bg-primary text-white py-2 rounded-lg hover:bg-blue-600 transition font-medium disabled:bg-gray-400"
            >
              {isLoading ? 'Importing...' : 'Import'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
