"use client";

import { useAuth } from "@/features/auth/components/AuthProvider";
import { useWorkspace } from "@/lib/data/workspace";
import { capitalizeInitial } from "@/lib/format";

export function usePracticeProfile() {
  const { user } = useAuth();
  const { data: workspace } = useWorkspace();
  const lawyerName = capitalizeInitial(user?.name || user?.email?.split("@")[0] || "Practice owner");
  const practiceName = workspace?.name || "Your practice";

  return {
    workspace,
    practiceName,
    practiceShort: practiceName,
    lawyerName,
    lawyerFirstName: lawyerName.split(/\s+/)[0],
    lawyerRole: "practice owner",
  };
}
