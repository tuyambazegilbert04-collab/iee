import type { ReactNode } from 'react'
import { DialogMotion, MotionContext } from './context'
import type { MotionMode } from './context'
export function MotionProvider({ mode, children }: { mode: MotionMode; children: ReactNode }) { return <MotionContext.Provider value={mode}><DialogMotion.Provider value={mode === 'normal'}>{children}</DialogMotion.Provider></MotionContext.Provider> }
