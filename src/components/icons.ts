import {
  Briefcase, Bus, Clapperboard, Coins, GraduationCap, HandCoins, HeartHandshake, HeartPulse, Gift, Receipt,
  ShoppingBag, Smartphone, Tag, Utensils, Wallet, type LucideIcon,
} from 'lucide-react'

const icons: Record<string, LucideIcon> = {
  food: Utensils, transport: Bus, shopping: ShoppingBag, bill: Receipt, phone: Smartphone, health: HeartPulse,
  education: GraduationCap, fun: Clapperboard, social: HeartHandshake, salary: Wallet, allowance: HandCoins,
  business: Briefcase, gift: Gift, other: Coins,
}

export const categoryIcon = (icon: string | undefined): LucideIcon => icons[icon ?? ''] ?? Tag
