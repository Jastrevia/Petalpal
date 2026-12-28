const { withEntitlementsPlist } = require('expo/config-plugins');

// Class reminders are laid out by the phone itself; nothing is ever pushed from a server. Expo's own notifications plugin
// always asks Apple for the push entitlement, which this app does not use and its signing profile does not have, so it is
// taken out again. Listed before expo-notifications in app.json: the mod added first runs last.
module.exports = config => withEntitlementsPlist(config, next => { delete next.modResults['aps-environment']; return next; });
