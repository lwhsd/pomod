import { getTasks, Task, getTasksEntries, getWeeklyData } from "@/app/lib";
import { useEffect, useState } from "react";
import animate from "@/app/styles/animations.module.css";
import styles from "@/app/ui/timer.module.css";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { motion, AnimatePresence, Variants } from 'framer-motion';

import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";


type QuickChartProps = {
    onClose: () => void
}
export default function QuickChart({ onClose }: QuickChartProps) {

    const [taskEntries, setTaskEntries] = useState<any>([])
    const [loading, setLoading] = useState<boolean>(false)
    const [direction, setDirection] = useState(0);
    const [index, setIndex] = useState(0);


    const [view, setView] = useState<"weekly" | "monthly">("weekly");
    const [charData, setCharData] = useState<any>()

    useEffect(() => {
        async function fetchTask() {
            try {
                setLoading(true)
                const tas = await getTasksEntries()
                setTaskEntries(tas)
            } catch (error) {
                console.log("Euwwe, things happened...")
            } finally {
                setLoading(false)
            }
        }

        fetchTask()
    }, [])

    useEffect(() => {
        if (taskEntries.length > 0) {
            getData('weekly')
        }

    }, [taskEntries, index])

    const getData = (view: "weekly" | "monthly") => {

        if (taskEntries.length <= 0 && loading) {
            return
        }

        setView(view)
        if (view === "weekly") {
            const cdata = taskEntries[index]?.weekly
            setCharData(cdata)
        } else {
            const cdata = taskEntries[index]?.monthly
            setCharData(cdata)
        }
    };

    const handleNext = () => {
        setDirection(1);
        setIndex((prev) => (prev + 1) % taskEntries?.length);
    };

    const handleBack = () => {
        setDirection(-1);
        setIndex((prev) => (prev - 1 + taskEntries?.length) % taskEntries?.length);
    };

    const variants: Variants = {
        enter: (dir: number) => ({
            x: dir > 0 ? 100 : -100,
            opacity: 0,
        }),
        center: {
            x: 0,
            opacity: 1,
        },
        exit: (dir: number) => ({
            x: dir > 0 ? -100 : 100,
            opacity: 0,
        }),
    };

    return (
        <div className={clsx(styles.settimer, 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50')}>
            <div className={clsx(
                styles.settimer,
                animate.dialogAnimateFromTop,
                'bg-white rounded-lg shadow-lg w-full max-w-[90vw] sm:max-w-md flex flex-col text-gray-600 px-4 py-6'
            )}>

                <button
                    onClick={onClose}
                    className="absolute -top-3 -right-3 w-12 h-12 
                        rounded-full bg-gray-100 hover:bg-gray-200 
                        flex items-center justify-center border border-gray-300 
                        transition-colors cursor-pointer"
                    aria-label="Close dialog"
                >
                    <X size={24} color={'var(--accent-highlight)'} />
                </button>

                <div className="flex w-full max-w-md items-center 
                    justify-between gap-2 pb-4 py-2">

                    <button className="w-10 h-10 rounded-full flex items-center justify-center 
                        hover:bg-gray-100 transition" onClick={handleBack}>
                        <ChevronLeft size={20} />
                    </button>
                    
                    <div className="relative flex-1 h-12 overflow-hidden border border-gray-300 rounded bg-white shadow-sm">
                        <AnimatePresence custom={direction} mode="wait">
                            <motion.div
                                key={index}
                                custom={direction}
                                variants={variants}
                                initial="enter"
                                animate="center"
                                exit="exit"
                                className="absolute w-full h-full flex items-center justify-center text-sm px-2"

                            >
                                {taskEntries ? (<div>
                                    {taskEntries[index]?.taskName}
                                </div>) : ''}
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    <button className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-gray-100 transition" onClick={handleNext}>
                        <ChevronRight size={20} />
                    </button>
                </div>
                {taskEntries && charData ? <>
                    <div className="flex justify-center mb-4 space-x-2">
                        <button
                            className={`px-4 py-2 rounded ${view === "weekly" ? "bg-timer-accent text-white" : "bg-gray-200"}`}
                            onClick={() => getData("weekly")}
                        >
                            Weekly
                        </button>
                        <button
                            className={`px-4 py-2 rounded ${view === "monthly" ? "bg-timer-accent text-white" : "bg-gray-200"}`}
                            onClick={() => getData("monthly")}
                        >
                            Monthly
                        </button>
                    </div>

                    <div className="w-full px-4">
                        <ResponsiveContainer width="100%" height={300}>
                            <BarChart
                                data={charData}
                                margin={{ top: 10, right: 16, left: -20, bottom: 0 }}
                            >
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="name" />
                                <YAxis />
                                <Tooltip />
                                <Bar dataKey="value" fill="#6366f1" barSize={28} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>

                    {/* Total Duration Display */}
                    <div className="w-full text-center mt-4 font-semibold text-gray-700">
                        {(() => {
                            const totalMinutes = charData.reduce((sum: number, item: any) => sum + (item.value || 0), 0);
                            const totalSeconds = totalMinutes * 60;
                            const hours = Math.floor(totalSeconds / 3600);
                            const minutes = Math.floor((totalSeconds % 3600) / 60);
                            const seconds = totalSeconds % 60;
                            return `Total: ${hours} hours ${minutes} minutes ${seconds} seconds`;
                        })()}
                    </div>

                </> : ''}

            </div>
        </div>
    )

}