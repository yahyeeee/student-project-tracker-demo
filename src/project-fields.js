export const fields = [
  { name: 'title', id: 'projectTitle', label: 'Project title', placeholder: 'e.g. Campus Lost and Found', max: 100 },
  { name: 'groupName', id: 'groupName', label: 'Group name', placeholder: 'e.g. Group 05', max: 50 },
  { name: 'description', id: 'description', label: 'Brief description', placeholder: 'What problem will your project solve?', max: 500 },
];

export const statuses = {
  pending: { label: 'Pending', badge: 'warning' },
  approved: { label: 'Approved', badge: 'success' },
  revision: { label: 'Needs revision', badge: 'danger' },
};
