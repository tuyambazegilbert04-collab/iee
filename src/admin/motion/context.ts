import { createContext } from 'react'
export type MotionMode = 'normal' | 'unavailable' | 'initialization-failure'
export const MotionContext = createContext<MotionMode>('normal')
export const DialogMotion = createContext(true)
