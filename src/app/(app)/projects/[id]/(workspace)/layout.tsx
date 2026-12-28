import { ProjectWorkspace } from "@/features/projects/workspace";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <ProjectWorkspace>{children}</ProjectWorkspace>;
}
