export function financialReviewForClient(financials = [], clientId) {
  const clientRecords = financials.filter((record) => record.client_id === clientId);
  const confirmedRecords = clientRecords.filter((record) => record.confirmed === true);
  const unconfirmedRecords = clientRecords.filter((record) => record.confirmed !== true);
  return {
    confirmedRecords,
    unconfirmedRecords,
    unconfirmedCount: unconfirmedRecords.length,
  };
}
