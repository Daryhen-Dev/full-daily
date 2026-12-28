"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Circle,
  CircleDot,
  Clock,
  Flag,
  FolderPlus,
  Layers,
  ListTodo,
  Loader2,
  Lock,
  PlayCircle,
  Plus,
  RotateCcw,
  Tag,
  Timer,
  User as UserIcon,
  Users,
} from "lucide-react";
import {
  useActivitiesStore,
  type ActivityItem,
  type ActivityListStatusFilter,
} from "@/stores/activities-store";
import type { ActivityPriorityValue } from "@/modules/activities/activities.schemas";
import { apiRequest } from "@/lib/api/client";
import { AppShell } from "@/components/layout/app-shell";
import {
  ActivityDialog,
  type ActivityDialogSubmitPayload,
} from "@/components/activities/activity-dialog";
import { CreateActivityListDialog } from "@/components/activities/create-list-dialog";
import { CreateCategoryDialog } from "@/components/activities/create-category-dialog";
import { CountdownBoard } from "@/components/activities/countdown-board";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

const PRIORITY_META: Record<
  ActivityPriorityValue,
  { label: string; rank: number; badgeClass: string }
> = {
  HIGH: {
    label: "Alta",
    rank: 0,
    badgeClass:
      "border-destructive/35 bg-destructive/10 text-destructive",
  },
  MEDIUM: {
    label: "Media",
    rank: 1,
    badgeClass:
      "border-amber-600/35 bg-amber-500/12 text-amber-800 dark:text-amber-300",
  },
  LOW: {
    label: "Baja",
    rank: 2,
    badgeClass:
      "border-emerald-600/35 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300",
  },
};

const STATUS_TABS: {
  value: ActivityListStatusFilter;
  label: string;
  icon: typeof Layers;
}[] = [
  { value: "ALL", label: "Todas", icon: Layers },
  { value: "OVERDUE", label: "Vencidas", icon: AlertTriangle },
  { value: "TODO", label: "Pendientes", icon: Circle },
  { value: "IN_PROGRESS", label: "En progreso", icon: PlayCircle },
  { value: "DONE", label: "Completadas", icon: CheckCircle2 },
];

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function formatScheduledAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return DATE_TIME_FORMATTER.format(date);
}

function formatOverdueElapsed(iso: string, nowMs: number): string {
  const diffMin = Math.max(
    1,
    Math.floor((nowMs - new Date(iso).getTime()) / 60_000)
  );
  if (diffMin < 60) return `Hace ${diffMin}m`;
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours < 24) return mins > 0 ? `Hace ${hours}h ${mins}m` : `Hace ${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `Hace ${days}d ${remHours}h` : `Hace ${days}d`;
}

export default function ActivitiesPage() {
  const router = useRouter();
  const {
    user,
    households,
    lists,
    categories,
    selectedListId,
    items,
    allItems,
    statusFilter,
    priorityFilter,
    categoryFilter,
    isInitializing,
    isLoadingItems,
    isLoadingAllItems,
    error,
    loadSessionAndData,
    selectList,
    setStatusFilter,
    setPriorityFilter,
    setCategoryFilter,
    createList,
    createCategory,
    createActivity,
    updateActivity,
    toggleDone,
    deleteActivity,
    logout,
  } = useActivitiesStore();

  const [viewMode, setViewMode] = useState<"countdown" | "lists">("countdown");
  const [activityDialogOpen, setActivityDialogOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ActivityItem | null>(
    null
  );
  const [listDialogOpen, setListDialogOpen] = useState(false);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [householdDialogOpen, setHouseholdDialogOpen] = useState(false);
  const [newHouseholdName, setNewHouseholdName] = useState("");
  const [creatingHousehold, setCreatingHousehold] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    loadSessionAndData().then((ok) => {
      if (active && !ok && !useActivitiesStore.getState().user) {
        router.replace("/login");
      }
    });
    return () => {
      active = false;
    };
  }, [loadSessionAndData, router]);

  const activeList = useMemo(
    () => lists.find((l) => l.id === selectedListId) ?? null,
    [lists, selectedListId]
  );

  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        const isOverdue =
          item.status !== "DONE" && new Date(item.scheduledAt).getTime() < nowMs;
        if (statusFilter === "OVERDUE") {
          if (!isOverdue) return false;
        } else if (statusFilter !== "ALL" && item.status !== statusFilter) {
          return false;
        }
        if (priorityFilter !== "ALL" && item.priority !== priorityFilter) {
          return false;
        }
        if (categoryFilter !== "ALL" && item.categoryId !== categoryFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aDone = a.status === "DONE" ? 1 : 0;
        const bDone = b.status === "DONE" ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        const aOverdue =
          a.status !== "DONE" && new Date(a.scheduledAt).getTime() < nowMs
            ? 0
            : 1;
        const bOverdue =
          b.status !== "DONE" && new Date(b.scheduledAt).getTime() < nowMs
            ? 0
            : 1;
        if (aOverdue !== bOverdue) return aOverdue - bOverdue;
        const timeDiff =
          new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
        if (timeDiff !== 0) return timeDiff;
        return PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank;
      });
  }, [items, statusFilter, priorityFilter, categoryFilter, nowMs]);

  const statusCounts = useMemo(() => {
    let overdue = 0;
    let todo = 0;
    let inProgress = 0;
    let done = 0;
    for (const item of items) {
      if (item.status === "DONE") {
        done += 1;
      } else {
        if (new Date(item.scheduledAt).getTime() < nowMs) overdue += 1;
        if (item.status === "TODO") todo += 1;
        if (item.status === "IN_PROGRESS") inProgress += 1;
      }
    }
    return {
      ALL: items.length,
      OVERDUE: overdue,
      TODO: todo,
      IN_PROGRESS: inProgress,
      DONE: done,
    };
  }, [items, nowMs]);

  const pendingCount = statusCounts.TODO + statusCounts.IN_PROGRESS;
  const doneCount = statusCounts.DONE;
  const overdueCount = statusCounts.OVERDUE;
  const hasListFilters =
    statusFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    categoryFilter !== "ALL";

  const resetListFilters = () => {
    setStatusFilter("ALL");
    setPriorityFilter("ALL");
    setCategoryFilter("ALL");
  };

  const openCreateActivity = () => {
    setEditingActivity(null);
    setActivityDialogOpen(true);
  };

  const openEditActivity = (item: ActivityItem) => {
    setEditingActivity(item);
    setActivityDialogOpen(true);
  };

  const handleSaveActivity = async (
    payload: ActivityDialogSubmitPayload,
    editingId?: string
  ) => {
    if (editingId) {
      await updateActivity(editingId, {
        listId: payload.listId,
        categoryId: payload.categoryId,
        title: payload.title,
        description: payload.description,
        priority: payload.priority,
        status: payload.status,
        scheduledAt: payload.scheduledAt,
        assignedToId: payload.assignedToId,
      });
    } else {
      await createActivity(payload.listId, {
        categoryId: payload.categoryId,
        title: payload.title,
        description: payload.description,
        priority: payload.priority,
        status: payload.status,
        scheduledAt: payload.scheduledAt,
        assignedToId: payload.assignedToId,
      });
    }
  };

  const handleToggleDone = async (item: ActivityItem) => {
    setTogglingId(item.id);
    try {
      await toggleDone(item);
    } finally {
      setTogglingId(null);
    }
  };

  const handleCreateHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newHouseholdName.trim().length < 2) return;
    setCreatingHousehold(true);
    try {
      await apiRequest("/api/v1/households", {
        method: "POST",
        body: JSON.stringify({ name: newHouseholdName.trim() }),
      });
      setNewHouseholdName("");
      setHouseholdDialogOpen(false);
      await loadSessionAndData();
    } finally {
      setCreatingHousehold(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  if (isInitializing || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-5xl space-y-4">
          <Skeleton className="h-12 w-full rounded-xl" />
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const canCreateActivity = lists.length > 0 && categories.length > 0;

  return (
    <AppShell
      activeModule="activities"
      user={user}
      mobileTitle={
        viewMode === "countdown"
          ? "Cronómetro en vivo"
          : (activeList?.name ?? "Actividades")
      }
      mobileSubtitle={
        viewMode === "countdown" ? (
          <>
            <Timer className="h-3 w-3 shrink-0" />
            <span>Todas las actividades</span>
          </>
        ) : activeList ? (
          activeList.visibility === "HOUSEHOLD" ? (
            <>
              <Users className="h-3 w-3 shrink-0" />
              <span className="truncate">
                {activeList.householdName ?? "Familia"}
              </span>
            </>
          ) : (
            <>
              <Lock className="h-3 w-3 shrink-0" />
              <span>Privada</span>
            </>
          )
        ) : undefined
      }
      onLogout={handleLogout}
      sidebarSection={(closeMobileDrawer) => (
        <div className="space-y-4">
          {/* Lists */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-2">
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Listas
              </span>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {lists.length}
              </span>
            </div>

            {lists.length === 0 ? (
              <p className="px-2 py-1 text-xs text-muted-foreground">
                Aún no tienes listas.
              </p>
            ) : (
              <div className="space-y-0.5">
                {lists.map((list) => {
                  const selected = list.id === selectedListId;
                  return (
                    <button
                      key={list.id}
                      type="button"
                      onClick={() => {
                        setViewMode("lists");
                        selectList(list.id);
                        closeMobileDrawer();
                      }}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        selected
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: list.color }}
                      />
                      <span className="flex-1 truncate">{list.name}</span>
                      {list.visibility === "HOUSEHOLD" ? (
                        <Users className="h-3 w-3 shrink-0 opacity-70" />
                      ) : (
                        <Lock className="h-3 w-3 shrink-0 opacity-70" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="space-y-1 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  closeMobileDrawer();
                  setListDialogOpen(true);
                }}
                className="h-8 w-full justify-start gap-2 text-xs"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Nueva lista
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  closeMobileDrawer();
                  setCategoryDialogOpen(true);
                }}
                className="h-8 w-full justify-start gap-2 text-xs"
              >
                <Tag className="h-3.5 w-3.5" />
                Nueva categoría
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  closeMobileDrawer();
                  setHouseholdDialogOpen(true);
                }}
                className="h-8 w-full justify-start gap-2 text-xs text-muted-foreground"
              >
                <Users className="h-3.5 w-3.5" />
                Nuevo grupo familiar
              </Button>
            </div>
          </div>

          {/* Categories quick filter */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-2">
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Categorías
              </span>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {categories.length}
              </span>
            </div>

            {categories.length === 0 ? (
              <p className="px-2 py-1 text-xs text-muted-foreground">
                Crea una categoría para clasificar tus actividades.
              </p>
            ) : (
              <div className="space-y-0.5">
                {categories.map((cat) => {
                  const selected = categoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCategoryFilter(selected ? "ALL" : cat.id);
                        closeMobileDrawer();
                      }}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                        selected
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                      }`}
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="flex-1 truncate">{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    >
      {/* Top workspace header */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {viewMode === "lists" && activeList && (
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: activeList.color }}
              />
            )}
            <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">
              {viewMode === "countdown"
                ? "Actividades en vivo"
                : (activeList?.name ?? "Actividades")}
            </h1>
            {viewMode === "lists" && activeList && (
              <Badge variant="secondary" className="gap-1 font-normal">
                {activeList.visibility === "HOUSEHOLD" ? (
                  <>
                    <Users className="h-3 w-3" />
                    {activeList.householdName ?? "Familia"}
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" />
                    Privada
                  </>
                )}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground tabular-nums sm:text-sm">
            {viewMode === "countdown" ? (
              `${allItems.filter((i) => i.status !== "DONE").length} activas · orden cronológico en tiempo real`
            ) : (
              <>
                {pendingCount} pendiente{pendingCount === 1 ? "" : "s"}
                {overdueCount > 0 && (
                  <>
                    {" · "}
                    <span className="font-medium text-destructive">
                      {overdueCount} vencida{overdueCount === 1 ? "" : "s"}
                    </span>
                  </>
                )}
                {" · "}
                {doneCount} completada{doneCount === 1 ? "" : "s"}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Animated view switcher */}
          <div
            role="tablist"
            aria-label="Modo de vista de actividades"
            className="inline-flex items-center rounded-lg border bg-muted/50 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "countdown"}
              onClick={() => setViewMode("countdown")}
              className={`relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "countdown"
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {viewMode === "countdown" && (
                <motion.span
                  layoutId="activities-view-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-md bg-primary shadow-xs"
                />
              )}
              <Timer className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">Cronómetro</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "lists"}
              onClick={() => setViewMode("lists")}
              className={`relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "lists"
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {viewMode === "lists" && (
                <motion.span
                  layoutId="activities-view-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-md bg-primary shadow-xs"
                />
              )}
              <ListTodo className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">Por listas</span>
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCategoryDialogOpen(true)}
            className="h-9"
          >
            <Tag className="mr-1.5 h-4 w-4" />
            Categoría
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canCreateActivity}
            onClick={openCreateActivity}
            className="h-9"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Nueva actividad
          </Button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Prerequisite banner if missing lists or categories */}
      {!canCreateActivity && (
        <div className="mb-5 rounded-xl border border-dashed bg-card p-6 text-center space-y-3">
          <p className="text-sm font-medium">
            {lists.length === 0
              ? "Primero crea una lista para organizar tus actividades."
              : "Crea al menos una categoría (por ejemplo Ejercicio o Tareas) para registrar actividades."}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {lists.length === 0 && (
              <Button size="sm" onClick={() => setListDialogOpen(true)}>
                <FolderPlus className="mr-1.5 h-4 w-4" />
                Crear primera lista
              </Button>
            )}
            {categories.length === 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCategoryDialogOpen(true)}
              >
                <Tag className="mr-1.5 h-4 w-4" />
                Crear primera categoría
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Main view: Live Countdown OR Per-list view */}
      {viewMode === "countdown" ? (
        isLoadingAllItems ? (
          <div className="space-y-3">
            <Skeleton className="h-44 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        ) : (
          <CountdownBoard
            items={allItems}
            lists={lists}
            categories={categories}
            categoryFilter={categoryFilter}
            onCategoryFilterChange={setCategoryFilter}
            togglingId={togglingId}
            canCreateActivity={canCreateActivity}
            onEditActivity={openEditActivity}
            onToggleDone={handleToggleDone}
            onCreateActivity={openCreateActivity}
          />
        )
      ) : (
        <>
      {/* Structured Filter Panel: Estado vs Prioridad vs Categoría */}
      {activeList && (
        <div className="mb-5 space-y-3.5 rounded-xl border bg-card/70 p-3.5">
          {/* Group 1: Estado (progreso) + Prioridad */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground shrink-0">
                <CircleDot className="h-3.5 w-3.5" />
                Estado
              </span>
              <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/50 p-1">
                {STATUS_TABS.map((tab) => {
                  const active = statusFilter === tab.value;
                  const Icon = tab.icon;
                  const count = statusCounts[tab.value];
                  const isOverdueTab = tab.value === "OVERDUE";
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setStatusFilter(tab.value)}
                      className={`relative inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "text-primary-foreground"
                          : isOverdueTab && count > 0
                            ? "text-destructive hover:text-destructive"
                            : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="list-status-pill"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 32,
                          }}
                          className={`absolute inset-0 rounded-md shadow-xs ${
                            isOverdueTab ? "bg-destructive" : "bg-primary"
                          }`}
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                      <span className="relative z-10">{tab.label}</span>
                      <span
                        className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                          active
                            ? "bg-white/20 text-white"
                            : isOverdueTab && count > 0
                              ? "bg-destructive/15 text-destructive"
                              : "bg-background/80 text-muted-foreground"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Priority filter + Reset */}
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="filter-priority"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground shrink-0"
              >
                <Flag className="h-3.5 w-3.5" />
                Prioridad
              </label>
              <select
                id="filter-priority"
                value={priorityFilter}
                onChange={(e) =>
                  setPriorityFilter(
                    e.target.value as ActivityPriorityValue | "ALL"
                  )
                }
                className="h-8 rounded-md border border-input bg-background px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="ALL">Todas</option>
                <option value="HIGH">Alta</option>
                <option value="MEDIUM">Media</option>
                <option value="LOW">Baja</option>
              </select>

              {hasListFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetListFilters}
                  className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="mr-1 h-3.5 w-3.5" />
                  Limpiar
                </Button>
              )}
            </div>
          </div>

          {/* Group 2: Categoría (visually separated color-coded tags) */}
          {categories.length > 0 && (
            <div className="flex flex-col gap-1.5 border-t border-border/60 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground shrink-0">
                <Tag className="h-3.5 w-3.5" />
                Categoría
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategoryFilter("ALL")}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    categoryFilter === "ALL"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Todas
                </button>
                {categories.map((cat) => {
                  const active = categoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        setCategoryFilter(active ? "ALL" : cat.id)
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-foreground/40 bg-accent text-foreground shadow-xs"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Overdue alert strip when overdue uncompleted items exist */}
      {activeList &&
        overdueCount > 0 &&
        statusFilter !== "OVERDUE" &&
        statusFilter !== "DONE" && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/35 bg-destructive/8 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-destructive font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Tienes {overdueCount} actividad
                {overdueCount === 1 ? "" : "es"} cuya fecha ya pasó y aún no{" "}
                {overdueCount === 1 ? "está completada" : "están completadas"}.
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setStatusFilter("OVERDUE")}
              className="h-7 border-destructive/40 bg-background/80 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              Ver vencidas ({overdueCount})
            </Button>
          </div>
        )}

      {/* Activity list */}
      {isLoadingItems ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card/60 px-6 py-12 text-center space-y-2.5">
          <p className="text-sm font-medium text-foreground">
            {items.length === 0
              ? "No hay actividades en esta lista todavía."
              : "Ninguna actividad coincide con los filtros actuales."}
          </p>
          <p className="text-xs text-muted-foreground">
            {items.length === 0
              ? "Agrega tu primera actividad con categoría, prioridad y fecha con hora."
              : "Prueba cambiando el estado, la prioridad o la categoría seleccionada."}
          </p>
          {items.length === 0 && canCreateActivity && (
            <div className="pt-1">
              <Button size="sm" onClick={openCreateActivity}>
                <Plus className="mr-1.5 h-4 w-4" />
                Agregar actividad
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => {
            const isDone = item.status === "DONE";
            const isOverdue =
              !isDone && new Date(item.scheduledAt).getTime() < nowMs;
            const priorityMeta = PRIORITY_META[item.priority];

            return (
              <div
                key={item.id}
                className={`group flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                  isOverdue
                    ? "border-destructive/40 bg-destructive/5 hover:border-destructive/60"
                    : "bg-card hover:border-primary/40"
                } ${isDone ? "opacity-70" : ""}`}
              >
                {/* Touch-friendly completion toggle */}
                <button
                  type="button"
                  disabled={togglingId === item.id}
                  onClick={() => handleToggleDone(item)}
                  aria-label={
                    isDone
                      ? `Marcar "${item.title}" como pendiente`
                      : `Marcar "${item.title}" como completada`
                  }
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                    isDone
                      ? "border-primary bg-primary text-primary-foreground"
                      : isOverdue
                        ? "border-destructive/50 bg-background hover:border-destructive"
                        : "border-input bg-background hover:border-primary"
                  }`}
                >
                  {isDone && <Check className="h-3.5 w-3.5" />}
                </button>

                {/* Main clickable card body */}
                <button
                  type="button"
                  onClick={() => openEditActivity(item)}
                  className="min-w-0 flex-1 text-left space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div
                        className={`text-sm font-medium leading-snug ${
                          isDone
                            ? "line-through text-muted-foreground"
                            : "text-foreground"
                        }`}
                      >
                        {item.title}
                      </div>
                      {item.description && (
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {item.description}
                        </p>
                      )}
                    </div>

                    {/* Top-right: Estado (progreso) + Prioridad (Flag icon) */}
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {isOverdue ? (
                        <Badge
                          variant="outline"
                          className="h-5 gap-1 border-destructive/40 bg-destructive/12 px-2 text-[11px] font-medium text-destructive tabular-nums"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          Vencida · {formatOverdueElapsed(item.scheduledAt, nowMs)}
                        </Badge>
                      ) : item.status === "IN_PROGRESS" ? (
                        <Badge
                          variant="outline"
                          className="h-5 gap-1 border-sky-500/40 bg-sky-500/12 px-2 text-[11px] font-medium text-sky-700 dark:text-sky-300"
                        >
                          <PlayCircle className="h-3 w-3" />
                          En progreso
                        </Badge>
                      ) : item.status === "DONE" ? (
                        <Badge
                          variant="outline"
                          className="h-5 gap-1 border-emerald-600/35 bg-emerald-600/10 px-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Completada
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="h-5 gap-1 border-border bg-muted/60 px-2 text-[11px] font-medium text-muted-foreground"
                        >
                          <Circle className="h-3 w-3" />
                          Pendiente
                        </Badge>
                      )}

                      <Badge
                        variant="outline"
                        className={`h-5 gap-1 px-2 text-[11px] font-medium ${priorityMeta.badgeClass}`}
                      >
                        <Flag className="h-3 w-3" />
                        {priorityMeta.label}
                      </Badge>
                    </div>
                  </div>

                  {/* Metadata row: Categoría chip + Fecha/Hora + Responsable */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-muted/60 px-2 py-0.5 font-medium text-foreground/90">
                      <Tag className="h-3 w-3 text-muted-foreground" />
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: item.categoryColor }}
                      />
                      {item.categoryName}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 tabular-nums ${
                        isOverdue ? "font-medium text-destructive" : ""
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      {formatScheduledAt(item.scheduledAt)}
                    </span>

                    {item.assignedToName && (
                      <span className="inline-flex items-center gap-1">
                        <UserIcon className="h-3.5 w-3.5 shrink-0" />
                        {item.assignedToName}
                      </span>
                    )}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Dialogs */}
      <ActivityDialog
        open={activityDialogOpen}
        onOpenChange={setActivityDialogOpen}
        lists={lists}
        categories={categories}
        households={households}
        currentUser={user}
        defaultListId={selectedListId}
        editingActivity={editingActivity}
        onSave={handleSaveActivity}
        onDelete={deleteActivity}
      />

      <CreateActivityListDialog
        open={listDialogOpen}
        onOpenChange={setListDialogOpen}
        households={households}
        onSubmitList={async (input) => {
          await createList(input);
        }}
      />

      <CreateCategoryDialog
        open={categoryDialogOpen}
        onOpenChange={setCategoryDialogOpen}
        households={households}
        onSubmitCategory={async (input) => {
          await createCategory(input);
        }}
      />

      <Dialog open={householdDialogOpen} onOpenChange={setHouseholdDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nuevo grupo familiar</DialogTitle>
            <DialogDescription>
              Crea un espacio compartido para colaborar en listas de actividades
              y calendarios de comidas.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateHousehold} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="act-household-name">Nombre del grupo</Label>
              <Input
                id="act-household-name"
                placeholder="Ej. Familia García"
                value={newHouseholdName}
                onChange={(e) => setNewHouseholdName(e.target.value)}
                required
                minLength={2}
              />
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setHouseholdDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={creatingHousehold}>
                {creatingHousehold && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Crear grupo
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
