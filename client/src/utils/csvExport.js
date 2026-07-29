export function downloadChannelsCsv(channels) {
  const headers = [
    'Name', 'Status', 'Last Deployed', 'Received', 'Filtered',
    'Queued', 'Sent', 'Errored', 'Source Connector', 'Inbound Type', 'Outbound Type',
  ];

  const rows = channels.map((c) => [
    c.name,
    c.state,
    c.deployedDate ? c.deployedDate.toISOString() : '',
    c.received,
    c.filtered,
    c.queued,
    c.sent,
    c.errored,
    c.sourceConnectorType,
    c.inboundDataType,
    c.outboundDataType,
  ]);

  const escape = (val) => {
    const s = String(val ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const csv = [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mirth-channels-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
