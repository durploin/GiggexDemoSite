import { parseAddress } from './addressParser';

async function testAddressParser() {
  // Sample address from the driver's license
  const rawAddress = "3241 GREENVILLE HWYFLAT ROCK, NC 28731-9587";

  try {
    console.log('Testing address parser with:', rawAddress);
    const result = await parseAddress(rawAddress);
    console.log('Parsed address components:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('Error parsing address:', error);
  }
}

// Run the test
testAddressParser().catch(console.error);
