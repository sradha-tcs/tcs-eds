// eslint-disable-next-line import/prefer-default-export
export function pushComponentEvent(eventType, componentId, data = {}) {
  const event = new CustomEvent('cmp:event', {
    detail: {
      type: eventType,
      id: componentId,
      ...data,
    },
  });
  document.dispatchEvent(event);
}
