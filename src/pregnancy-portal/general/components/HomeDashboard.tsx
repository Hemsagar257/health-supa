import type { MealHubSubTab } from "./MealPlanningHub";
import type {
  AppLanguage,
  Appointment,
  AshaWorker,
  DoctorProfile,
  MoodCheckIn,
  NutritionLog,
  PortalTab,
  PregnantWoman,
  RiskFlag,
} from "../types/maternal";

interface HomeDashboardProps {
  woman: PregnantWoman;
  asha: AshaWorker;
  doctors: DoctorProfile[];
  appointments: Appointment[];
  language: AppLanguage;
  todayMood?: MoodCheckIn;
  todayNutrition?: NutritionLog;
  moodLogs: MoodCheckIn[];
  nutritionLogs: NutritionLog[];
  gentleFlags: RiskFlag[];
  onSelectDate: (isoDate: string) => void;
  onNavigate: (tab: PortalTab) => void;
  onOpenMealPlanning?: (subTab: MealHubSubTab) => void;
  onQuickAddWater: () => void;
}

export function HomeDashboard(_props: HomeDashboardProps) {
  return <div className="min-h-[60vh]" />;
}
