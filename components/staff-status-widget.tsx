"use client";

import { Users, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";

interface StaffMember {
  id: string;
  userId: string;
  user: {
    id: string;
    name: string | null;
    email: string | null;
    image: string | null;
  };
  jobTitle: string | null;
  status:
    | "OFFLINE"
    | "LOGGED_IN_CLOCKED_OUT"
    | "LOGGED_OUT_CLOCKED_IN"
    | "CLOCKED_IN"
    | "ON_BREAK";
  isLoggedIn: boolean;
  isClockedIn: boolean;
  currentEntry?: {
    id: string;
    clockIn: string;
    breakStart: string | null;
    status: string;
  } | null;
  lastSeen?: string | null;
}

interface StaffStatusWidgetProps {
  companyId: string;
  companyName?: string;
  colorVariant?: "red" | "purple" | "indigo" | "teal" | "amber" | "pink";
}

export function StaffStatusWidget({
  companyId,
  companyName,
  colorVariant = "purple",
}: StaffStatusWidgetProps) {
  const [loading, setLoading] = useState(true);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [lastUpdate, setLastUpdate] = useState<number>(Date.now());

  useEffect(() => {
    const fetchStaffStatus = async (isInitial = false) => {
      try {
        const response = await fetch(
          `/api/time-tracking/staff-status?companyId=${companyId}&lastUpdate=${lastUpdate}`
        );
        const data = await response.json();

        if (data.success) {
          // Only update state if data actually changed
          setStaffMembers((prev) => {
            const prevJson = JSON.stringify(prev);
            const newJson = JSON.stringify(data.staff || []);

            // If nothing changed, don't trigger re-render
            if (prevJson === newJson && !isInitial) {
              return prev;
            }

            return data.staff || [];
          });

          if (data.hasChanges) {
            setLastUpdate(Date.now());
          }
        }
      } catch (error) {
        console.error("Failed to fetch staff status:", error);
      } finally {
        if (isInitial) {
          setLoading(false);
        }
      }
    };

    if (companyId) {
      fetchStaffStatus(true);

      // Check for updates every 10 seconds (reduced flashing)
      // This only re-renders if data actually changed
      const interval = setInterval(() => fetchStaffStatus(false), 10000);

      // Also listen for custom events from audit log
      const handleStatusChange = (event: CustomEvent) => {
        if (event.detail?.companyId === companyId) {
          fetchStaffStatus(false);
        }
      };

      window.addEventListener(
        "staff-status-change",
        handleStatusChange as EventListener
      );

      return () => {
        clearInterval(interval);
        window.removeEventListener(
          "staff-status-change",
          handleStatusChange as EventListener
        );
      };
    }
  }, [companyId, lastUpdate]);

  // Every company card shares the brand surface; the alternating tone keeps
  // side-by-side cards from blending together without leaving the palette.
  const getColorClasses = () =>
    colorVariant === "red" || colorVariant === "pink"
      ? "bg-primary/90 text-primary-foreground"
      : "bg-primary text-primary-foreground";

  const getStatusColor = (member: StaffMember) => {
    // Logged in AND clocked in (ideal working state)
    if (member.status === "CLOCKED_IN") {
      return "bg-chart-1";
    }
    // On break
    if (member.status === "ON_BREAK") {
      return "bg-chart-5";
    }
    // Logged in but not clocked in
    if (member.status === "LOGGED_IN_CLOCKED_OUT") {
      return "bg-chart-2";
    }
    // Clocked in but logged out (problem state!)
    if (member.status === "LOGGED_OUT_CLOCKED_IN") {
      return "bg-destructive";
    }
    // Offline
    return "bg-muted-foreground";
  };

  const getStatusLabel = (member: StaffMember) => {
    if (member.status === "CLOCKED_IN") {
      return "Working";
    }
    if (member.status === "ON_BREAK") {
      return "On Break";
    }
    if (member.status === "LOGGED_IN_CLOCKED_OUT") {
      return "Online - Not Working";
    }
    if (member.status === "LOGGED_OUT_CLOCKED_IN") {
      return "Not Clocked Out";
    }
    return "Offline";
  };

  const activeCounts = {
    working: staffMembers.filter((m) => m.status === "CLOCKED_IN").length,
    break: staffMembers.filter((m) => m.status === "ON_BREAK").length,
    online: staffMembers.filter((m) => m.status === "LOGGED_IN_CLOCKED_OUT")
      .length,
    error: staffMembers.filter((m) => m.status === "LOGGED_OUT_CLOCKED_IN")
      .length,
    offline: staffMembers.filter((m) => m.status === "OFFLINE").length,
  };

  if (loading) {
    return (
      <Card className="overflow-hidden border-2 shadow-lg">
        <CardContent className="pt-6">
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin dark:text-gray-200" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden border-2 shadow-lg">
      {/* Gradient Header */}
      <div className={`relative px-6 py-8 ${getColorClasses()}`}>
        {/* Content */}
        <div className="relative text-center space-y-3">
          <div className="flex flex-col items-center justify-center gap-1">
            <div className="flex items-center gap-2">
              <Users className="h-6 w-6 drop-shadow-lg" />
              {companyName && (
                <h1 className="text-2xl font-black opacity-90">
                  {companyName}
                </h1>
              )}
            </div>
          </div>

          {/* Status Summary */}
          <div className="flex items-center justify-center gap-3 text-xs flex-wrap">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-primary-foreground/70 shadow-lg" />
              <span className="font-semibold">
                {activeCounts.working} Working
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-primary-foreground/70 shadow-lg" />
              <span className="font-semibold">{activeCounts.break} Break</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-primary-foreground/70 shadow-lg" />
              <span className="font-semibold">
                {activeCounts.online} Online
              </span>
            </div>
            {activeCounts.error > 0 && (
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-destructive shadow-lg" />
                <span className="font-semibold">
                  {activeCounts.error} Error
                </span>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-primary-foreground/70 shadow-lg" />
              <span className="font-semibold">
                {activeCounts.offline} Offline
              </span>
            </div>
          </div>

          {/* Total Count */}
          <div className="pt-2">
            <div className="text-5xl font-bold tracking-tight drop-shadow-2xl">
              {staffMembers.length}
            </div>
            <p className="w-1/2 mx-auto text-sm font-medium opacity-90 tracking-wide mt-1">
              Online Members
            </p>
          </div>
        </div>
      </div>

      {/* Staff List */}
      <CardContent className="p-0">
        <ScrollArea className="h-[400px] w-full">
          <div className="p-2 space-y-1">
            {staffMembers.length === 0 ? (
              <div className="text-center py-8 dark:text-gray-200 text-sm">
                No staff members found
              </div>
            ) : (
              staffMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center gap-2 p-2 rounded-md hover:bg-muted/50 transition-colors"
                >
                  <div className="relative shrink-0">
                    <Avatar className="h-8 w-8">
                      <AvatarImage
                        src={member.user.image || undefined}
                        alt={member.user.name || "Staff"}
                      />
                      <AvatarFallback className="text-xs">
                        {member.user.name
                          ?.split(" ")
                          .map((n) => n[0])
                          .join("")
                          .toUpperCase() || "??"}
                      </AvatarFallback>
                    </Avatar>
                    {/* Status Indicator */}
                    <div
                      className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-gray-900 ${getStatusColor(
                        member
                      )}`}
                    />
                  </div>

                  <div className="flex-1 min-w-0 overflow-hidden">
                    <p className="text-xs font-semibold truncate">
                      {member.user.name || "Unknown"}
                    </p>
                    <p className="text-[10px] dark:text-gray-200 truncate">
                      {member.jobTitle || "Staff"}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <div
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                        member.status === "CLOCKED_IN"
                          ? "bg-chart-1/10 text-chart-1"
                          : member.status === "ON_BREAK"
                          ? "bg-chart-5/15 text-chart-5"
                          : member.status === "LOGGED_IN_CLOCKED_OUT"
                          ? "bg-chart-2/15 text-chart-2"
                          : member.status === "LOGGED_OUT_CLOCKED_IN"
                          ? "bg-destructive/10 text-destructive"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {getStatusLabel(member)}
                    </div>
                    {member.currentEntry && (
                      <div className="text-[10px] dark:text-gray-200 mt-0.5">
                        {new Date(
                          member.currentEntry.clockIn
                        ).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    )}
                    {member.status === "OFFLINE" && member.lastSeen && (
                      <div className="text-[10px] dark:text-gray-200 mt-0.5">
                        {new Date(member.lastSeen).toLocaleDateString([], {
                          month: "short",
                          day: "numeric",
                        })}{" "}
                        {new Date(member.lastSeen).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
