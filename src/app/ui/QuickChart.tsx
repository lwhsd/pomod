import { getTasksEntries } from "@/app/lib";
import { useEffect, useCallback, useState } from "react";
import animate from "@/app/styles/animations.module.css";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { motion, AnimatePresence, Variants } from 'framer-motion';

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";

type ChartItem = { name: string; value: number };

type QuickChartProps = {
  onClose: () => void;
};

type TaskEntryData = {
  taskName: string;
  weekly?: ChartItem[];
  monthly?: ChartItem[];
  entries?: unknown[];
};

export default function QuickChart({ onClose }: QuickChartProps) {
  const [taskEntries, setTaskEntries] = useState<TaskEntryData[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [direction, setDirection] = useState(0);
  const [index, setIndex] = useState(0);

  const [view, setView] = useState<"weekly" | "monthly">("weekly");
  const [charData, setCharData] = useState<ChartItem[]>([]);

  useEffect(() => {
    async function fetchTask() {
      try {
        setLoading(true);
        const tas = await getTasksEntries();
        setTaskEntries(tas || []);
      } catch {
        console.error("Failed to fetch task entries");
      } finally {
        setLoading(false);
      }
    }

    fetchTask();
  }, []);

  const getData = useCallback((selectedView: "weekly" | "monthly") => {
    if (taskEntries.length === 0) return;

    setView(selectedView);
    const currentTask = taskEntries[index];
    if (selectedView === "weekly") {
      setCharData(currentTask?.weekly || []);
    } else {
      setCharData(currentTask?.monthly || []);
    }
  }, [taskEntries, index]);

  useEffect(() => {
    if (taskEntries.length > 0) {
      getData(view);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskEntries, index, view]);

  const handleNext = () => {
    setDirection(1);
    setIndex((prev) => (prev + 1) % taskEntries.length);
  };

  const handleBack = () => {
    setDirection(-1);
    setIndex((prev) => (prev - 1 + taskEntries.length) % taskEntries.length);
  };

  const variants: Variants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 80 : -80,
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
    },
    exit: (dir: number) => ({
      x: dir > 0 ? -80 : 80,
      opacity: 0,
    }),
  };

  // Formatted duration calculation (hours, minutes, seconds)
  const formatTotalTime = () => {
    if (!charData || charData.length === 0) return "0h 0m 0s";
    const totalMinutes = charData.reduce((sum: number, item: ChartItem) => sum + (item.value || 0), 0);
    const totalSeconds = Math.round(totalMinutes * 60);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;

    return `${h}h ${m}m ${s}s`;
  };

  return (
    /* Backdrop Overlay */
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      
      {/* Main Modal Card */}
      <div
        className={clsx(
          animate.bounceModal,
          "w-full max-w-[440px] bg-timer-surface text-timer-text border border-timer-highlight rounded-2xl shadow-xl overflow-hidden flex flex-col"
        )}
      >
        {/* Header with Navigation & Close Button */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-timer-highlight">
          
          {/* Task Title Switcher */}
          <div className="flex items-center gap-1 flex-1">
            <button
              onClick={handleBack}
              disabled={!taskEntries.length}
              className="p-1 rounded-lg text-timer-muted hover:text-timer-text hover:bg-black/5 dark:hover:bg-white/10 transition-colors disabled:opacity-30"
            >
              <ChevronLeft size={18} />
            </button>

            <div className="relative flex-1 h-8 overflow-hidden flex items-center justify-center">
              <AnimatePresence custom={direction} mode="wait">
                <motion.div
                  key={index}
                  custom={direction}
                  variants={variants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="absolute w-full flex items-center justify-center text-sm font-semibold text-timer-text px-2 truncate"
                >
                  {taskEntries.length > 0
                    ? taskEntries[index]?.taskName || "Unnamed Task"
                    : loading
                    ? "Loading..."
                    : "No Tasks Found"}
                </motion.div>
              </AnimatePresence>
            </div>

            <button
              onClick={handleNext}
              disabled={!taskEntries.length}
              className="p-1 rounded-lg text-timer-muted hover:text-timer-text hover:bg-black/5 dark:hover:bg-white/10 transition-colors disabled:opacity-30"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {/* Close Button */}
          <button
            onClick={onClose}
            className="p-1.5 ml-2 rounded-lg text-timer-muted hover:text-timer-text hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 flex flex-col gap-5">
          
          {/* Segmented View Switcher */}
          <div className="self-center flex p-1 bg-timer-bg border border-timer-highlight rounded-xl">
            <button
              className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-all ${
                view === "weekly"
                  ? "bg-timer-accent text-white shadow-xs"
                  : "text-timer-muted hover:text-timer-text"
              }`}
              onClick={() => getData("weekly")}
            >
              Weekly
            </button>
            <button
              className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-all ${
                view === "monthly"
                  ? "bg-timer-accent text-white shadow-xs"
                  : "text-timer-muted hover:text-timer-text"
              }`}
              onClick={() => getData("monthly")}
            >
              Monthly
            </button>
          </div>

          {/* Recharts Wrapper Box */}
          <div className="bg-timer-bg/50 border border-timer-highlight rounded-xl p-3 flex flex-col gap-1">
            <div className="flex justify-between items-center px-1 text-[10px] text-timer-muted font-medium">
              <span>Minutes</span>
              <span className="capitalize">{view} Overview</span>
            </div>

            <div className="w-full h-52">
              {charData && charData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={charData}
                    margin={{ top: 12, right: 8, left: -24, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" opacity={0.5} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                      axisLine={{ stroke: "var(--border-subtle)" }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                      axisLine={{ stroke: "var(--border-subtle)" }}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                        borderRadius: "0.75rem",
                        color: "var(--text-primary)",
                        fontSize: "0.75rem",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                      }}
                      itemStyle={{ color: "var(--text-primary)" }}
                    />
                    <Bar
                      dataKey="value"
                      fill="var(--accent-color)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-timer-muted">
                  No chart data available
                </div>
              )}
            </div>
          </div>

          {/* Total Duration Display Card */}
          <div className="flex items-center justify-between px-4 py-3 bg-timer-bg border border-timer-highlight rounded-xl">
            <span className="text-xs text-timer-muted font-medium">Total Time Spent</span>
            <span className="text-sm font-semibold text-timer-text">
              {formatTotalTime()}
            </span>
          </div>

        </div>

      </div>
    </div>
  );
}