import dns from 'dns/promises';
import ipaddr from 'ipaddr.js';

export async function validateSafeUrl(targetUrl: string): Promise<boolean> {
  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    throw new Error('Invalid URL format');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('SSRF Blocked: Only HTTP and HTTPS protocols are permitted.');
  }

  const hostname = parsed.hostname;

  // Resolve DNS to IP
  const addresses = await dns.lookup(hostname, { all: true });
  if (!addresses || addresses.length === 0) {
    throw new Error('SSRF Blocked: Destination host could not be resolved.');
  }

  for (const { address } of addresses) {
    const parsedIp = ipaddr.parse(address);
    const range = parsedIp.range();

    // Block private networks, loopbacks, link-local, carrier-grade NAT, cloud metadata
    const blockedRanges = [
      'loopback',
      'private',
      'linkLocal',
      'uniqueLocal',
      'carrierGradeNat',
      'broadcast',
      'reserved'
    ];

    if (blockedRanges.includes(range)) {
      throw new Error(`SSRF Blocked: Access to private/internal network (${address} - ${range}) is forbidden.`);
    }

    // Explicit AWS/GCP/Azure Metadata IP Block (169.254.169.254)
    if (address === '169.254.169.254') {
      throw new Error('SSRF Blocked: Access to cloud instance metadata is strictly forbidden.');
    }
  }

  return true;
}
