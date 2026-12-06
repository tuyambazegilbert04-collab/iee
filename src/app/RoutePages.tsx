import { useEffect, useLayoutEffect, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { WORKING_BRANCH_IDENTITY as identity } from '../types/governance'
import { PageLayout } from './AppLayout'
import { HomePage } from './PublicPages'

type PageInfo = { title: string; summary: string }

export function PageMeta({ title, summary }: PageInfo) {
  useLayoutEffect(() => {
    document.title =
      title === identity.shortName ? title : `${title} | ${identity.shortName}`
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', summary)
  }, [title, summary])
  return null
}

export function Page({
  info,
  children,
}: {
  info: PageInfo
  children: ReactNode
}) {
  return (
    <>
      <PageMeta {...info} />
      <PageLayout page={info}>{children}</PageLayout>
    </>
  )
}

export function Home({ info }: { info: PageInfo }) {
  const { hash } = useLocation()
  useEffect(() => {
    if (!hash) return
    try {
      document
        .getElementById(decodeURIComponent(hash.slice(1)))
        ?.scrollIntoView()
    } catch {
      // Malformed fragments do not prevent rendering the homepage.
    }
  }, [hash])
  return (
    <>
      <PageMeta {...info} />
      <HomePage />
    </>
  )
}
