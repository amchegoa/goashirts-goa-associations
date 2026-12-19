import { createHash, randomUUID } from 'node:crypto'
import type { Request, Response } from 'express'
import { sessionSecret } from './auth.ts'

export const DEVICE_COOKIE = 'gs_device'
const DEVICE_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 365
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export interface DeviceContext {
  deviceId: string
  ipHash: string
}

export function hashIp(ip: string | undefined): string {
  const salt = process.env.IP_HASH_SALT || sessionSecret()
  return createHash('sha256').update(`${salt}:${ip || 'unknown'}`).digest('hex')
}

type DeviceRequest = Request & { gsDevice?: DeviceContext }

export function ensureDevice(req: Request, res: Response): DeviceContext {
  const deviceReq = req as DeviceRequest
  if (deviceReq.gsDevice) return deviceReq.gsDevice

  const existing = String(req.cookies?.[DEVICE_COOKIE] ?? '')
  const deviceId = UUID_RE.test(existing) ? existing : randomUUID()
  if (!req.cookies) req.cookies = {}
  req.cookies[DEVICE_COOKIE] = deviceId
  res.cookie(DEVICE_COOKIE, deviceId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: DEVICE_MAX_AGE_MS,
  })
  const context = { deviceId, ipHash: hashIp(req.ip) }
  deviceReq.gsDevice = context
  return context
}

export function sameSignupSignal(left: string | null | undefined, right: string | null | undefined): boolean {
  return Boolean(left && right && left === right)
}

export interface DeviceDailyAttempt {
  deviceId: string
  istDate: string
  firstUserId: string | null
  guestPlayed: boolean
}

export function dailyRankDecision(
  attempt: DeviceDailyAttempt | null,
  userId: string,
  guestSync: boolean,
): { ranked: boolean; claimFirstUser: boolean } {
  if (!attempt) return { ranked: true, claimFirstUser: true }
  if (attempt.firstUserId && attempt.firstUserId !== userId) {
    return { ranked: false, claimFirstUser: false }
  }
  if (guestSync) return { ranked: true, claimFirstUser: !attempt.firstUserId }
  if (attempt.guestPlayed && attempt.firstUserId !== userId) {
    return { ranked: false, claimFirstUser: false }
  }
  return { ranked: true, claimFirstUser: !attempt.firstUserId }
}
