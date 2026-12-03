/**
 * Public operator / legal / contact configuration for The Hidden Gems.
 *
 * This file is the single source of truth for values shown on:
 * - Public footer
 * - /contact
 * - Terms of Service, Privacy Policy, Cookie Policy (and related notices)
 *
 * Rules:
 * - Do not invent legal facts. Prefer `null` over guesses.
 * - `null` or `""` means “not published yet” for that field.
 * - Set `publishLegalIdentity` to `true` only when you are ready for the filled
 *   name / contact details to appear on public pages.
 * - Delivery of the contact form still uses `CONTACT_WEBHOOK_URL` in `.env`
 *   (never store secrets here).
 */

export type SitePublicInfo = {
  /**
   * When `false`, public pages keep the “identity pending” notices even if
   * some fields below are filled (draft / preview mode).
   * When `true`, helpers publish name + contact details that are non-null.
   */
  publishLegalIdentity: boolean;

  operator: {
    /** Legal / contracting party name (controller under GDPR). */
    legalName: string | null;
    /** Brand / trading name if different from legalName. */
    tradingName: string | null;
    /** Finnish Oy, sole trader, or other. */
    entityType: 'oy' | 'sole_trader' | 'other' | null;
    /** Finnish business ID (Y-tunnus), if any. */
    businessId: string | null;
    /** VAT / ALV ID, if any. */
    vatId: string | null;
    /** Registered country (ISO 3166-1 alpha-2), e.g. "FI". */
    countryCode: string | null;
    /** Street / registered address line 1. */
    addressLine1: string | null;
    addressLine2: string | null;
    postalCode: string | null;
    city: string | null;
    /** Region / state (optional). */
    region: string | null;
  };

  contacts: {
    /** General support inbox (footer + Contact). */
    generalEmail: string | null;
    /** GDPR / privacy requests (Art. 13). May match generalEmail. */
    privacyEmail: string | null;
    /** Legal / IP / DSA recipient contact. May match generalEmail. */
    legalEmail: string | null;
    /** Contact for competent authorities (DSA Art. 11). May match legalEmail. */
    authorityEmail: string | null;
    /** Public phone — omit (`null`) if you do not want it listed. */
    phone: string | null;
    /** Public contact route path. */
    contactPagePath: string;
  };

  privacy: {
    /** Whether a Data Protection Officer is appointed. */
    hasDpo: boolean | null;
    dpoName: string | null;
    dpoEmail: string | null;
    /**
     * Product minimum age policy.
     * Finnish ISS consent context often references 13 — confirm with counsel.
     */
    minimumAge: number | null;
    /** Whether the product implements age gates / parental consent UX. */
    ageVerificationImplemented: boolean;
  };

  infrastructure: {
    /** Production host, e.g. "vercel". */
    hostingProvider: string | null;
    hostingRegion: string | null;
    /** Supabase project region, e.g. "eu-central-1". */
    supabaseRegion: string | null;
    cloudinaryCloudName: string | null;
    cloudinaryRegionNote: string | null;
    mapboxAccountRegionNote: string | null;
    /** Whether DPAs / SCCs with main processors are confirmed. */
    processorAgreementsConfirmed: boolean | null;
  };

  retention: {
    /**
     * Short English phrases for the Privacy Policy.
     * Only values verified from real configuration — never invent periods.
     */
    accountAfterDeletion: string | null;
    securityLogs: string | null;
    backups: string | null;
    moderationReports: string | null;
    supportMessages: string | null;
    cloudinaryBinariesAfterContentDelete: string | null;
  };

  legal: {
    /** Primary governing-law framing, e.g. "Finland". */
    governingLawCountry: string | null;
    /**
     * Short dispute-venue note. Must not override mandatory EU consumer rights.
     * Leave null until counsel reviews.
     */
    disputeVenueNote: string | null;
    /** DSA enterprise size bucket (affects some Art. 15–22 duties). */
    dsaEnterpriseSize: 'micro' | 'small' | 'other' | 'unknown' | null;
    /** Whether counsel treats the service as an “online platform” under the DSA. */
    dsaOnlinePlatform: boolean | null;
  };

  documents: {
    /** ISO dates (YYYY-MM-DD) shown as last-updated / effective dates. */
    termsEffectiveDate: string | null;
    privacyEffectiveDate: string | null;
    cookiesEffectiveDate: string | null;
    /**
     * Shared stamp for About, How it works, Community guidelines, Help.
     * Keep in sync with legal docs unless a page needs its own revision later.
     */
    pagesEffectiveDate: string | null;
    termsVersion: string | null;
    privacyVersion: string | null;
    cookiesVersion: string | null;
    pagesVersion: string | null;
    /** Name used in the © line. */
    copyrightHolder: string | null;
  };

  links: {
    dataProtectionOmbudsmanFi: string;
    traficomDsa: string;
    /** Canonical public site URL. */
    publicSiteUrl: string | null;
    /**
     * Google Play listing. Leave null until the listing is live —
     * footer still shows the badge as unavailable / pending.
     */
    googlePlayUrl: string | null;
    /** App Store listing. Null = show “iOS coming soon” in the footer. */
    appStoreUrl: string | null;
  };

  notices: {
    /**
     * Banner when `operator.addressLine1` is empty.
     * - `null` → auto-generated English notice
     * - `""` → hide the banner entirely
     * - any other string → use that exact text on all pages
     */
    incompleteAddressBanner: string | null;
    /** Internal-only notes — not rendered on public pages. */
    internal: string | null;
  };
};

export const sitePublicInfo: SitePublicInfo = {
  publishLegalIdentity: true,

  operator: {
    legalName: 'The Hidden Gems',
    tradingName: 'The Hidden Gems',
    entityType: 'sole_trader',
    businessId: null,
    vatId: null,
    countryCode: null,
    addressLine1: null,
    addressLine2: null,
    postalCode: null,
    city: null,
    region: null,
  },

  contacts: {
    generalEmail: 'info@thehiddengems.net',
    privacyEmail: 'info@thehiddengems.net',
    legalEmail: 'info@thehiddengems.net',
    authorityEmail: 'info@thehiddengems.net',
    phone: null,
    contactPagePath: '/contact',
  },

  privacy: {
    hasDpo: false,
    dpoName: null,
    dpoEmail: null,
    minimumAge: 13,
    ageVerificationImplemented: false,
  },

  infrastructure: {
    hostingProvider: 'vercel',
    hostingRegion: 'eu-central-1',
    supabaseRegion: 'eu-central-1',
    cloudinaryCloudName: 'thehiddengems',
    cloudinaryRegionNote: 'eu-central-1',
    mapboxAccountRegionNote: 'eu-central-1',
    processorAgreementsConfirmed: false,
  },

  retention: {
    accountAfterDeletion: null,
    securityLogs: null,
    backups: null,
    moderationReports: null,
    supportMessages: null,
    cloudinaryBinariesAfterContentDelete: null,
  },

  legal: {
    governingLawCountry: 'Finland',
    disputeVenueNote: null,
    dsaEnterpriseSize: null,
    dsaOnlinePlatform: null,
  },

  documents: {
    termsEffectiveDate: '2026-12-02',
    privacyEffectiveDate: '2026-12-02',
    cookiesEffectiveDate: '2026-12-02',
    pagesEffectiveDate: '2026-12-02',
    termsVersion: '1.0',
    privacyVersion: '1.0',
    cookiesVersion: '1.0',
    pagesVersion: '1.0',
    copyrightHolder: 'The Hidden Gems',
  },

  links: {
    dataProtectionOmbudsmanFi: 'https://tietosuoja.fi/en',
    traficomDsa:
      'https://www.traficom.fi/en/data-economy-and-data-intermediation/questions-and-answers-about-digital-services-act',
    publicSiteUrl: 'https://thehiddengems.net',
    // Fill when the Play listing is published (package: com.hiddengems.app).
    googlePlayUrl: null,
    appStoreUrl: null,
  },

  notices: {
    // Empty string = do not show incomplete-address banners on public pages.
    // Fill operator.addressLine1 when ready; keep gaps in listMissingPublicInfoFields().
    incompleteAddressBanner: '',
    internal: null,
  },
};

export type PublicDocKind = 'terms' | 'privacy' | 'cookies' | 'pages';

/** Resolved “Last updated” + “Version …” lines for any public doc. */
export function getPublicDocMeta(
  kind: PublicDocKind,
  info: SitePublicInfo = sitePublicInfo,
): { updated?: string; version?: string } {
  const docs = info.documents;
  const dateByKind: Record<PublicDocKind, string | null> = {
    terms: docs.termsEffectiveDate,
    privacy: docs.privacyEffectiveDate,
    cookies: docs.cookiesEffectiveDate,
    pages: docs.pagesEffectiveDate ?? docs.termsEffectiveDate,
  };
  const versionByKind: Record<PublicDocKind, string | null> = {
    terms: docs.termsVersion,
    privacy: docs.privacyVersion,
    cookies: docs.cookiesVersion,
    pages: docs.pagesVersion ?? docs.termsVersion,
  };
  return {
    updated: formatDocUpdatedLine(dateByKind[kind]) ?? undefined,
    version: formatDocVersionLine(versionByKind[kind]) ?? undefined,
  };
}

/**
 * Top-of-page incomplete-address banner.
 * Returns `undefined` when the street address is filled or the notice is suppressed.
 */
export function getIncompleteAddressBanner(
  detail?: string,
  info: SitePublicInfo = sitePublicInfo,
): string | undefined {
  if (nonEmpty(info.operator.addressLine1)) return undefined;

  const custom = info.notices.incompleteAddressBanner;
  if (custom === '') return undefined;
  const customText = nonEmpty(custom);
  if (customText) return customText;

  if (detail?.trim()) {
    return `A full street address is not yet published. ${detail.trim()}`;
  }
  return 'A full street address is not yet published. Locality-level contact details and email/phone are listed where available on this site.';
}

function nonEmpty(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/** True when identity may be shown publicly (flag + name + at least one email). */
export function isLegalIdentityReady(info: SitePublicInfo = sitePublicInfo): boolean {
  if (!info.publishLegalIdentity) return false;
  const hasName = Boolean(nonEmpty(info.operator.legalName));
  const hasEmail = Boolean(
    nonEmpty(info.contacts.privacyEmail) || nonEmpty(info.contacts.generalEmail),
  );
  return hasName && hasEmail;
}

export function getDisplayOperatorName(info: SitePublicInfo = sitePublicInfo): string | null {
  return nonEmpty(info.operator.tradingName) ?? nonEmpty(info.operator.legalName);
}

export function getPrimaryContactEmail(info: SitePublicInfo = sitePublicInfo): string | null {
  return (
    nonEmpty(info.contacts.generalEmail) ??
    nonEmpty(info.contacts.privacyEmail) ??
    nonEmpty(info.contacts.legalEmail)
  );
}

export function getPrivacyContactEmail(info: SitePublicInfo = sitePublicInfo): string | null {
  return nonEmpty(info.contacts.privacyEmail) ?? getPrimaryContactEmail(info);
}

/** Postal / locality lines only (street may still be null). */
export function formatOperatorAddressLines(info: SitePublicInfo = sitePublicInfo): string[] {
  const { addressLine1, addressLine2, postalCode, city, region, countryCode } = info.operator;
  const lines: string[] = [];
  if (nonEmpty(addressLine1)) lines.push(addressLine1!.trim());
  if (nonEmpty(addressLine2)) lines.push(addressLine2!.trim());

  const locality = [nonEmpty(postalCode), nonEmpty(city)].filter(Boolean).join(' ');
  if (locality) lines.push(locality);
  if (nonEmpty(region)) lines.push(region!.trim());
  if (nonEmpty(countryCode)) lines.push(countryCode!.trim());
  return lines;
}

export function formatOperatorAddressInline(info: SitePublicInfo = sitePublicInfo): string | null {
  const lines = formatOperatorAddressLines(info);
  return lines.length ? lines.join(', ') : null;
}

export function formatEntityTypeLabel(info: SitePublicInfo = sitePublicInfo): string | null {
  switch (info.operator.entityType) {
    case 'oy':
      return 'limited company (Oy)';
    case 'sole_trader':
      return 'sole trader';
    case 'other':
      return 'other legal form';
    default:
      return null;
  }
}

/** Human-readable EN date from YYYY-MM-DD. */
export function formatPublicDocDate(iso: string | null | undefined): string | null {
  const value = nonEmpty(iso ?? null);
  if (!value) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDocUpdatedLine(iso: string | null | undefined): string | null {
  const formatted = formatPublicDocDate(iso);
  return formatted ? `Last updated: ${formatted}` : null;
}

export function formatDocVersionLine(version: string | null | undefined): string | null {
  const value = nonEmpty(version ?? null);
  return value ? `Version ${value}` : null;
}

/** Compact English paragraphs for controller / operator sections. */
export function buildOperatorIdentityParagraphs(info: SitePublicInfo = sitePublicInfo): string[] {
  if (!isLegalIdentityReady(info)) {
    return [
      'The legal operator of The Hidden Gems (contracting party and data controller) is not yet fully published. Registered street address details may still be incomplete.',
    ];
  }

  const name = nonEmpty(info.operator.legalName)!;
  const entity = formatEntityTypeLabel(info);
  const address = formatOperatorAddressInline(info);
  const email = getPrimaryContactEmail(info);
  const privacy = getPrivacyContactEmail(info);
  const phone = nonEmpty(info.contacts.phone);
  const site = nonEmpty(info.links.publicSiteUrl);

  const paragraphs: string[] = [];
  paragraphs.push(
    entity
      ? `The service is operated by ${name}, acting as a ${entity} under the laws of ${info.legal.governingLawCountry ?? 'Finland'}.`
      : `The service is operated by ${name}.`,
  );

  const ids: string[] = [];
  if (nonEmpty(info.operator.businessId)) ids.push(`Business ID: ${info.operator.businessId}`);
  if (nonEmpty(info.operator.vatId)) ids.push(`VAT: ${info.operator.vatId}`);
  if (ids.length) paragraphs.push(ids.join('. ') + '.');

  // Street address is optional: only publish locality lines when present.
  // Do not tell end users that a street address is "missing".
  if (address) {
    paragraphs.push(`Contact address: ${address}.`);
  }

  if (email) paragraphs.push(`Email: ${email}.`);
  if (privacy && privacy !== email) paragraphs.push(`Privacy requests: ${privacy}.`);
  if (phone) paragraphs.push(`Phone: ${phone}.`);
  if (site) paragraphs.push(`Website: ${site}.`);

  if (info.privacy.hasDpo) {
    const dpoBits = [nonEmpty(info.privacy.dpoName), nonEmpty(info.privacy.dpoEmail)]
      .filter(Boolean)
      .join(' — ');
    paragraphs.push(
      dpoBits
        ? `Data Protection Officer: ${dpoBits}.`
        : 'A Data Protection Officer has been designated.',
    );
  } else {
    paragraphs.push('No Data Protection Officer has been designated for this service.');
  }

  return paragraphs;
}

export function buildInfrastructureSummary(info: SitePublicInfo = sitePublicInfo): string[] {
  const rows: string[] = [];
  if (info.infrastructure.hostingProvider) {
    rows.push(
      `Hosting: ${info.infrastructure.hostingProvider}${
        info.infrastructure.hostingRegion ? ` (${info.infrastructure.hostingRegion})` : ''
      }.`,
    );
  }
  if (info.infrastructure.supabaseRegion) {
    rows.push(`Supabase project region (configured): ${info.infrastructure.supabaseRegion}.`);
  }
  if (info.infrastructure.cloudinaryCloudName) {
    rows.push(
      `Cloudinary cloud: ${info.infrastructure.cloudinaryCloudName}${
        info.infrastructure.cloudinaryRegionNote
          ? ` (${info.infrastructure.cloudinaryRegionNote})`
          : ''
      }.`,
    );
  }
  if (info.infrastructure.mapboxAccountRegionNote) {
    rows.push(`Mapbox account region note: ${info.infrastructure.mapboxAccountRegionNote}.`);
  }
  if (info.infrastructure.processorAgreementsConfirmed === false) {
    rows.push(
      'Processor agreements (DPAs / SCCs) with main providers are not yet marked as confirmed in this configuration.',
    );
  } else if (info.infrastructure.processorAgreementsConfirmed === true) {
    rows.push(
      'Processor agreements with main providers are marked as confirmed in this configuration.',
    );
  }
  return rows;
}

export function buildRetentionTableRows(info: SitePublicInfo = sitePublicInfo): string[][] {
  const entries: Array<[string, string | null]> = [
    ['Account after deletion', info.retention.accountAfterDeletion],
    ['Security logs', info.retention.securityLogs],
    ['Backups', info.retention.backups],
    ['Moderation reports', info.retention.moderationReports],
    ['Support messages', info.retention.supportMessages],
    [
      'Cloudinary binaries after content delete',
      info.retention.cloudinaryBinariesAfterContentDelete,
    ],
  ];
  return entries
    .filter(([, value]) => nonEmpty(value))
    .map(([label, value]) => [label, value!.trim()]);
}

/** Fields still empty that are useful before launch (informational). */
export function listMissingPublicInfoFields(info: SitePublicInfo = sitePublicInfo): string[] {
  const missing: string[] = [];
  const push = (path: string, value: unknown) => {
    if (value === null || value === '') missing.push(path);
  };

  push('operator.legalName', info.operator.legalName);
  push('operator.addressLine1', info.operator.addressLine1);
  push('operator.postalCode', info.operator.postalCode);
  push('operator.city', info.operator.city);
  push('operator.countryCode', info.operator.countryCode);
  push('contacts.generalEmail', info.contacts.generalEmail);
  push('contacts.privacyEmail', info.contacts.privacyEmail);
  push('infrastructure.hostingProvider', info.infrastructure.hostingProvider);
  push('infrastructure.supabaseRegion', info.infrastructure.supabaseRegion);
  push('retention.securityLogs', info.retention.securityLogs);
  push('retention.backups', info.retention.backups);
  push('legal.dsaEnterpriseSize', info.legal.dsaEnterpriseSize);
  push('documents.termsEffectiveDate', info.documents.termsEffectiveDate);
  push('documents.privacyEffectiveDate', info.documents.privacyEffectiveDate);
  push('links.publicSiteUrl', info.links.publicSiteUrl);

  return missing;
}
