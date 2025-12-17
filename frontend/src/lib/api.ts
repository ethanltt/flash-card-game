/**
 * API Client for communicating with the backend
 * 
 * Usage:
 * import { api } from '@/lib/api'
 * 
 * const data = await api.get('/endpoint')
 * const result = await api.post('/endpoint', { payload })
 */

import axios, { AxiosInstance } from 'axios'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'

class APIClient {
  private client: AxiosInstance

  constructor() {
    this.client = axios.create({
      baseURL: API_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    // Add token to requests if available
    this.client.interceptors.request.use((config) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    })
  }

  async get<T = unknown>(url: string) {
    const response = await this.client.get<T>(url)
    return response.data
  }

  async post<T = unknown>(url: string, data?: unknown) {
    const response = await this.client.post<T>(url, data)
    return response.data
  }

  async put<T = unknown>(url: string, data?: unknown) {
    const response = await this.client.put<T>(url, data)
    return response.data
  }

  async delete<T = unknown>(url: string) {
    const response = await this.client.delete<T>(url)
    return response.data
  }
}

export const api = new APIClient()
