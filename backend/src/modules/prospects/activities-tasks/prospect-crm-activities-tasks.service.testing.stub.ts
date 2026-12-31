import { ProspectActivityType, ProspectTaskStatus } from '@prisma/client';
import { ProspectCrmActivitiesTasksService } from './prospect-crm-activities-tasks.service';

export function prospectCrmActivitiesTasksServiceTestingStub(): Pick<
  ProspectCrmActivitiesTasksService,
  'listActivitiesAdmin' | 'createActivityAdmin' | 'listTasksAdmin' | 'createTaskAdmin' | 'updateTaskAdmin'
> {
  return {
    listActivitiesAdmin: async () => ({ items: [], nextCursor: null }),
    createActivityAdmin: async () => ({
      id: 'activity-stub',
      prospectId: 'prospect-stub',
      activityType: ProspectActivityType.NOTE,
      summary: null,
      body: null,
      occurredAt: new Date(0),
      createdByUserId: null,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    }),
    listTasksAdmin: async () => ({ items: [], nextCursor: null }),
    createTaskAdmin: async () => ({
      id: 'task-stub',
      prospectId: 'prospect-stub',
      title: 'stub',
      dueAt: null,
      status: ProspectTaskStatus.OPEN,
      assigneeUserId: null,
      createdByUserId: null,
      completedAt: null,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    }),
    updateTaskAdmin: async () => ({
      id: 'task-stub',
      prospectId: 'prospect-stub',
      title: 'stub',
      dueAt: null,
      status: ProspectTaskStatus.OPEN,
      assigneeUserId: null,
      createdByUserId: null,
      completedAt: null,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    }),
  };
}

export const prospectsCrmActivitiesTasksServiceProvider = {
  provide: ProspectCrmActivitiesTasksService,
  useValue: prospectCrmActivitiesTasksServiceTestingStub(),
};