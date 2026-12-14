# 03 — Compliance and regulatory posture

This document is a product design constraint, not legal advice. A US securities lawyer reviews it before launch, and a Chinese lawyer reviews it if users or data from mainland China are involved.

## Positioning

The platform is an evaluation platform, not an investment service. External copy uses one phrase everywhere: AI due diligence evaluation platform, research competition, case study benchmark. The words investment platform, fundraising matchmaking, roadshow, investment advice and guaranteed return are banned from product copy.

## Five red lines

Five red lines are written into product requirements and never implemented:

1. No fundraising: the platform never collects, holds or moves money. No payments, custody, co-investment or profit shares.
2. No promotion: no live projects seeking money are shown, and no specific target is recommended. No hot or featured deals.
3. No brokerage: no contact channel between project owners and users, no introductions, no negotiation, no deal-making.
4. No advice: no actionable investment recommendation about any specific entity. Aggregated results always carry the label evaluation data, not investment advice.
5. No transaction-linked fees: no success fees, commissions, carried interest or paid placement.

Three separations support the red lines: the operating entity is separate from any licensed firm, case data is used only for evaluation, and the platform never touches funds.

## Zero revenue

The platform takes no fees, accepts no sponsors and sells no data.
Operating costs are carried by the operator.

There are no subscriptions, paid APIs, sponsorships, ads, brand partnerships or report sales. If the platform ever needs to share costs, the compliance analysis must be redone first, because adding a fee changes the regulatory character of the service.

## Case sources

Only three sources are allowed:

| source | type value | handling |
|---|---|---|
| synthetic cases built by the platform | synthetic | marked synthetic, built-in ground truth, L3 reconstruction |
| closed historical cases from public records | historical | marked historical with as_of date, public sources cited, L2 desensitization mandatory |
| licensed and desensitized real cases | licensed | case licence signed, contacts and current fundraising status removed, L2 desensitization mandatory |

Live deals are refused. Listed companies and companies with publicly traded securities are excluded from cases. Every package carries case.type, case.solicitation set to none, case.as_of and case.desensitization; the server refuses to publish a package without them.

## Desensitization levels

- L1 entity desensitization: company, founder, customer and product names replaced by stable codes; contact details, URLs, logos and slogans removed; geography reduced to region.
- L2 numerical desensitization: L1 plus amounts scaled by one constant and dates shifted by one offset, preserving ratios, growth rates, unit economics and time intervals. L2 is the default for real cases.
- L3 synthetic reconstruction: a fictional company and data set built from the patterns of real cases, with built-in ground truth and no mapping back to any real entity.

Codes and constants are consistent across the whole package. The mapping table is stored encrypted on the platform side and never enters a package.

## De-identification audit

Before release every real case passes an audit: a reverse-lookup test with a context-free model or search engine, a scan for unique phrases and rare metric combinations, a cross-document consistency check, and a secret scan. The audit id is written into the manifest. The desensitization plan is shipped with the package as DESENSITIZATION.md and desensitization.json and must itself pass the reverse-lookup and secret scans.

## Access and disclaimer

The platform is invite-only: registration and cases open by invitation, and public pages carry no case data.
Public pages hold only the method, the leaderboard, the FAQ and reports. Case pages and APIs are not indexed. Invite codes are single use, bound to an email and expire.

Every case page and the terms carry the same statements: the platform provides research and evaluation only and does not constitute securities offering, solicitation or investment advice; all cases are historical, synthetic or licensed and desensitized, not live offerings; the platform does not participate in any transaction, does not touch funds and charges no transaction fees; users may not use platform content to raise money or advise third parties; all analysis results are evaluation data and must not be used as an investment basis.

## US and China posture

The operating entity and servers are in the United States. Under US law, with no offering of securities, no compensation, no brokerage activity and no pool of funds, registration and licensing obligations under the Securities Act, the Advisers Act and the Exchange Act are generally not triggered. Anti-fraud rules still apply: case labels must be true and AI capability claims must not be exaggerated. State privacy law, DMCA, FTC and sanctions screening are handled separately.

Under Chinese law the licensing risk is low because there is no issuance, no fee, no matchmaking, no money flow and no single-stock recommendation. Zero revenue does not remove obligations on personal information protection, data security and AI content labelling when mainland users or personal information are processed. Because servers are in the US, cross-border transfer rules apply if any mainland personal information is involved; the simplest posture is not to promote in mainland China and not to process mainland personal information.

## What the platform never ships

- project registration or fundraising material upload by third parties
- in-app messaging, business card exchange, meetings, NDA signing
- investment intent, allocation, subscription, payment, custody
- recommend for you, match investors, hot projects ranked by investment value
- fundraising countdowns, roadshows, funding progress
- any fee, sponsorship, ad slot or data sale
