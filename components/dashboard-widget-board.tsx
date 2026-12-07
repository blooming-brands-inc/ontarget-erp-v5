"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { GripVertical } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export interface DashboardWidget {
  id: string;
  label: string;
  node: React.ReactNode;
}

interface DashboardWidgetBoardProps {
  widgets: DashboardWidget[];
  className?: string;
}

const PREFERENCES_ENDPOINT = "/api/dashboard/preferences";

/**
 * Keeps the saved order and the widgets that exist right now in sync: widgets
 * that were saved but no longer render are dropped, and widgets added after the
 * order was saved are appended instead of disappearing.
 */
function mergeOrder(saved: string[], available: string[]): string[] {
  const known = saved.filter((id) => available.includes(id));
  const added = available.filter((id) => !known.includes(id));
  return [...known, ...added];
}

export function DashboardWidgetBoard({
  widgets,
  className,
}: DashboardWidgetBoardProps) {
  const availableIds = useMemo(() => widgets.map((widget) => widget.id), [
    widgets,
  ]);
  const [order, setOrder] = useState<string[]>(availableIds);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  // Widgets can arrive after the first paint (companies load async).
  useEffect(() => {
    setOrder((current) => mergeOrder(current, availableIds));
  }, [availableIds]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await fetch(PREFERENCES_ENDPOINT, {
          cache: "no-store",
        });
        if (!response.ok) return;

        const data = await response.json();
        const saved: unknown = data?.preferences?.widgetOrder;
        if (cancelled || !Array.isArray(saved)) return;

        const savedIds = saved.filter(
          (id): id is string => typeof id === "string"
        );
        setOrder((current) => mergeOrder(savedIds, current));
      } catch (error) {
        console.error("Failed to load dashboard layout:", error);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(async (nextOrder: string[]) => {
    try {
      const response = await fetch(PREFERENCES_ENDPOINT, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ widgetOrder: nextOrder }),
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    } catch (error) {
      console.error("Failed to save dashboard layout:", error);
      toast.error("Could not save your dashboard layout");
    }
  }, []);

  const moveWidget = (sourceId: string, targetId: string) => {
    const fromIndex = order.indexOf(sourceId);
    const toIndex = order.indexOf(targetId);
    if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return;

    const nextOrder = [...order];
    nextOrder.splice(fromIndex, 1);
    nextOrder.splice(toIndex, 0, sourceId);

    setOrder(nextOrder);
    void persist(nextOrder);
  };

  const handleDragStart = (event: React.DragEvent, id: string) => {
    setDraggingId(id);
    event.dataTransfer.effectAllowed = "move";
    // Firefox refuses to start a drag without payload data.
    event.dataTransfer.setData("text/plain", id);
  };

  const handleDragOver = (event: React.DragEvent, id: string) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (id !== dropTargetId) setDropTargetId(id);
  };

  const handleDrop = (event: React.DragEvent, id: string) => {
    event.preventDefault();
    const sourceId = event.dataTransfer.getData("text/plain") || draggingId;
    setDraggingId(null);
    setDropTargetId(null);
    if (sourceId) moveWidget(sourceId, id);
  };

  const orderedWidgets = order
    .map((id) => widgets.find((widget) => widget.id === id))
    .filter((widget): widget is DashboardWidget => Boolean(widget));

  return (
    <div className={cn("grid grid-cols-1 md:grid-cols-4 gap-6", className)}>
      {orderedWidgets.map((widget) => (
        <div
          key={widget.id}
          draggable
          onDragStart={(event) => handleDragStart(event, widget.id)}
          onDragEnd={() => {
            setDraggingId(null);
            setDropTargetId(null);
          }}
          onDragOver={(event) => handleDragOver(event, widget.id)}
          onDrop={(event) => handleDrop(event, widget.id)}
          className={cn(
            "relative cursor-grab active:cursor-grabbing transition-all",
            draggingId === widget.id && "opacity-40",
            dropTargetId === widget.id &&
              draggingId !== widget.id &&
              "ring-2 ring-primary/50 rounded-xl"
          )}
        >
          <span
            className="absolute right-3 top-3 z-20 rounded-md bg-background/70 p-1 text-foreground/60 backdrop-blur-sm"
            title={`Drag ${widget.label} to move it`}
          >
            <GripVertical className="h-4 w-4" />
          </span>
          {widget.node}
        </div>
      ))}
    </div>
  );
}
