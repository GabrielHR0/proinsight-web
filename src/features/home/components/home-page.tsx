import { useState } from 'react'
import { BackButton } from '@/components/ui/back-button'
import { DayHeader } from './day-header'
import { OverviewCard } from './overview-card'
import { DailyProgress } from './daily-progress'
import { QuickActions } from './quick-actions'
import { ExploreFirstBanner } from './explore-first-banner'
import { NextAssessmentCard } from './next-assessment-card'
import { BirthdayCard } from './birthday-card'
import { WeeklyPerformance } from './weekly-performance'
import { RecentActivity } from './recent-activity'
import { PeriodTabs } from './period-tabs'
import { ActivityList } from './activity-list'
import { ReassessmentList } from './reassessment-list'
import { Separator } from './separator'
import { SettingsContent } from '@/features/settings/components/settings-content'

type View = 'home' | 'settings'

export function HomePage() {
  const [view, setView] = useState<View>('home')

  return (
    <div className="flex min-h-dvh flex-col bg-primary">
      <div className="flex shrink-0 flex-col px-6 pt-10 pb-8 md:px-10">
        <div className="mx-auto flex w-full max-w-5xl flex-col">
          {view === 'home' ? (
            <>
              <DayHeader onSettingsClick={() => setView('settings')} />
              <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-12 md:items-stretch">
                <div className="md:col-span-7">
                  <OverviewCard />
                </div>
                <div className="md:col-span-5">
                  <DailyProgress />
                </div>
              </div>
              <QuickActions />
            </>
          ) : (
            <div className="flex items-center gap-3">
              <BackButton onClick={() => setView('home')} />
              <div>
                <h1 className="text-primary-foreground text-2xl font-bold">Configurações</h1>
                <p className="text-primary-foreground/80 text-sm">Personalize sua experiência</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div
        key={view}
        className="bg-background flex flex-1 flex-col rounded-t-[40px] px-6 pt-8 pb-8 shadow-sm animate-in slide-in-from-bottom fade-in duration-300 md:rounded-t-[48px] md:px-10"
      >
        {view === 'home' ? (
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
            <ExploreFirstBanner />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
              <div className="flex flex-col gap-6 lg:col-span-7">
                <NextAssessmentCard />
                <PeriodTabs>
                  <ActivityList />
                </PeriodTabs>
                <Separator />
                <WeeklyPerformance />
              </div>

              <div className="flex flex-col gap-6 lg:col-span-5">
                <ReassessmentList />
                <Separator />
                <BirthdayCard />
                <Separator />
                <RecentActivity />
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-5xl">
            <SettingsContent />
          </div>
        )}
        <div className="h-32 shrink-0 md:hidden" />
      </div>
    </div>
  )
}
