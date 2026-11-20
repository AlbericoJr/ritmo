'use client';

import {
  Apple,
  Bike,
  BookOpen,
  Brain,
  Code2,
  Coffee,
  Droplets,
  Dumbbell,
  Footprints,
  Heart,
  Leaf,
  Moon,
  Music2,
  Pencil,
  Sparkles,
  Sun,
} from 'lucide-react';
const icons = {
  droplet: Droplets,
  book: BookOpen,
  dumbbell: Dumbbell,
  code: Code2,
  moon: Moon,
  brain: Brain,
  footprints: Footprints,
  heart: Heart,
  leaf: Leaf,
  coffee: Coffee,
  sun: Sun,
  sparkles: Sparkles,
  pencil: Pencil,
  music: Music2,
  bike: Bike,
  apple: Apple,
};
export function HabitIcon({ name, size = 21 }: { name: string; size?: number }) {
  const Icon = icons[name as keyof typeof icons] ?? Sparkles;
  return <Icon size={size} strokeWidth={1.8} />;
}
