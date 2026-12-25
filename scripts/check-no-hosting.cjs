const fs = require('fs');
const path = require('path');

const firebaseJsonPath = path.join(__dirname, '..', 'firebase.json');
const firebaseJson = JSON.parse(fs.readFileSync(firebaseJsonPath, 'utf8'));

if (Object.prototype.hasOwnProperty.call(firebaseJson, 'hosting')) {
  console.error('ERROR: Firebase Hosting is configured in sneakers_spicy_app.');
  console.error('Firebase Hosting is deployed only from the web folder (sneakers-spicy).');
  console.error('Remove the "hosting" key from firebase.json before deploying.');
  process.exit(1);
}

console.log('OK: No Firebase Hosting configuration found in sneakers_spicy_app.');
console.log('Firebase Hosting is deployed only from the sneakers-spicy web folder.');
