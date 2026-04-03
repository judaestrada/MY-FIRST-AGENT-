export enum TaskStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  result?: string;
  thought?: string;
}

export interface AgentState {
  goal: string;
  tasks: Task[];
  isWorking: boolean;
  logs: string[];
}
