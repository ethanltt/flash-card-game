'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/lib/context'
import { api } from '@/lib/api'
import type { ImportResponse } from '@/types'

export default function ImportPage() {
  const router = useRouter()
  const { user } = useAuth()
  const [sheetUrl, setSheetUrl] = useState('')
  const [vocabName, setVocabName] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [successData, setSuccessData] = useState<ImportResponse | null>(null)
  const [urlError, setUrlError] = useState('')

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

  const validateGoogleSheetsUrl = (url: string): boolean => {
    const googleSheetsPattern = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[a-zA-Z0-9_-]+/
    return googleSheetsPattern.test(url)
  }

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const url = e.target.value
    setSheetUrl(url)
    
    if (url && !validateGoogleSheetsUrl(url)) {
      setUrlError('Please enter a valid Google Sheets URL')
    } else {
      setUrlError('')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccessData(null)

    if (!validateGoogleSheetsUrl(sheetUrl)) {
      setUrlError('Please enter a valid Google Sheets URL')
      return
    }

    setIsLoading(true)

    try {
      const response = await api.importGoogleSheet(sheetUrl, vocabName)
      setSuccessData(response)
      setSheetUrl('')
      setVocabName('')
    } catch (err: any) {
      const errorMessage = err.response?.data?.detail || err.response?.data?.message || 'Failed to import vocabulary'
      
      // Handle specific error types
      if (errorMessage.includes('header') || errorMessage.includes('column')) {
        setError('Missing required columns. Please ensure your sheet has "word", "definition", and "group" columns.')
      } else if (errorMessage.includes('permission') || errorMessage.includes('access')) {
        setError('Cannot access the spreadsheet. Please make sure it is shared with "Anyone with the link".')
      } else if (errorMessage.includes('not found') || errorMessage.includes('invalid')) {
        setError('Invalid Google Sheets URL. Please check the URL and try again.')
      } else {
        setError(errorMessage)
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <Link href="/dashboard" className="text-blue-600 hover:underline">
            ← Back to Dashboard
          </Link>
        </nav>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8">Import Vocabulary</h1>
        
        <div className="bg-white rounded-lg shadow p-8">
          <h2 className="text-xl font-semibold mb-6">From Google Sheets</h2>
          
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700 font-medium">Import Failed</p>
              <p className="text-red-600 text-sm mt-1">{error}</p>
            </div>
          )}

          {successData && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-700 font-medium">✓ Successfully imported vocabulary!</p>
              <p className="text-green-600 text-sm mt-1">
                Imported {successData.wordsImported} words into &quot;{successData.vocabulary.name}&quot;
              </p>
              <div className="mt-3 flex gap-2">
                <Link
                  href={`/vocabularies/${successData.vocabulary.id}`}
                  className="inline-block bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded text-sm"
                >
                  View Vocabulary
                </Link>
                <Link
                  href={`/game?vocab=${successData.vocabulary.id}`}
                  className="inline-block bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded text-sm"
                >
                  Start Playing
                </Link>
              </div>
            </div>
          )}
          
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Vocabulary Name *
              </label>
              <input
                type="text"
                value={vocabName}
                onChange={(e) => setVocabName(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g., Spanish Vocabulary Chapter 1"
                required
                disabled={isLoading}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Google Sheets URL *
              </label>
              <input
                type="url"
                value={sheetUrl}
                onChange={handleUrlChange}
                className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  urlError ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                required
                disabled={isLoading}
              />
              {urlError && (
                <p className="mt-1 text-sm text-red-600">{urlError}</p>
              )}
              <p className="mt-2 text-sm text-gray-600">
                Make sure the sheet is publicly accessible (share with &quot;Anyone with the link&quot;)
              </p>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold mb-2 text-blue-900">📋 Required Format</h3>
              <p className="text-sm text-gray-700 mb-3">
                Your Google Sheet must have the following columns in the first row:
              </p>
              <div className="bg-white rounded border border-blue-100 p-3 mb-3">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-1 px-2 font-semibold text-blue-800">word</th>
                      <th className="text-left py-1 px-2 font-semibold text-blue-800">definition</th>
                      <th className="text-left py-1 px-2 font-semibold text-blue-800">group</th>
                    </tr>
                  </thead>
                  <tbody className="text-gray-600">
                    <tr>
                      <td className="py-1 px-2">apple</td>
                      <td className="py-1 px-2">a red or green fruit</td>
                      <td className="py-1 px-2">fruits</td>
                    </tr>
                    <tr>
                      <td className="py-1 px-2">carrot</td>
                      <td className="py-1 px-2">an orange vegetable</td>
                      <td className="py-1 px-2">vegetables</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <ul className="text-sm text-gray-700 list-disc list-inside space-y-1">
                <li><strong>word</strong> - The vocabulary word to learn</li>
                <li><strong>definition</strong> - The meaning or translation</li>
                <li><strong>group</strong> - Category for organizing words (e.g., &quot;Chapter 1&quot;, &quot;Verbs&quot;)</li>
              </ul>
            </div>

            <button
              type="submit"
              disabled={isLoading || !sheetUrl || !vocabName || !!urlError}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-medium transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Importing...
                </>
              ) : (
                '📥 Import Vocabulary'
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  )
}
