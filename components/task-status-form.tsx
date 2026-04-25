"use client";

import { updateTaskStatusAction, type TaskActionState } from "@/app/tasks/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useActionState } from "react";

const initialState: TaskActionState = {};

const statuses = [
  { value: "todo", label: "A faire" },
  { value: "in_progress", label: "En cours" },
  { value: "blocked", label: "Bloquee" },
  { value: "done", label: "Terminee" },
];

export function TaskStatusForm({
  taskId,
  currentStatus,
}: {
  taskId: string;
  currentStatus: string;
}) {
  const [state, formAction, isPending] = useActionState(
    updateTaskStatusAction,
    initialState,
  );

  return (
    <form action={formAction} className="grid gap-3 rounded-2xl bg-slate-50 p-4">
      <input type="hidden" name="taskId" value={taskId} />
      <div className="grid gap-2">
        <Label htmlFor={`task-status-${taskId}`}>Changer le statut</Label>
        <select
          id={`task-status-${taskId}`}
          name="status"
          defaultValue={currentStatus}
          className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          {statuses.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </select>
      </div>

      {state.error ? <p className="text-sm text-red-700">{state.error}</p> : null}
      {state.success ? (
        <p className="text-sm text-emerald-700">{state.success}</p>
      ) : null}

      <Button type="submit" disabled={isPending} className="rounded-full">
        {isPending ? "Mise a jour..." : "Mettre a jour"}
      </Button>
    </form>
  );
}
