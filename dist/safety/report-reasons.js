"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.REPORT_REASON_KEYS = exports.REPORT_REASONS = void 0;
exports.REPORT_REASONS = [
    {
        key: 'spam',
        label: 'Spam',
        description: 'Unwanted or repetitive content.',
    },
    {
        key: 'harassment',
        label: 'Harassment or bullying',
        description: 'Targeting or intimidating a person.',
    },
    {
        key: 'hate',
        label: 'Hate speech',
        description: 'Attacking people for who they are.',
    },
    {
        key: 'violence',
        label: 'Violence or threats',
        description: 'Threats, graphic violence, or dangerous acts.',
    },
    {
        key: 'nudity',
        label: 'Nudity or sexual content',
        description: 'Sexual or explicit material.',
    },
    {
        key: 'scam',
        label: 'Scam or fraud',
        description: 'Fake jobs, payments, or misleading offers.',
    },
    {
        key: 'impersonation',
        label: 'Impersonation',
        description: 'Pretending to be someone else or another business.',
    },
    {
        key: 'misinformation',
        label: 'False information',
        description: 'Knowingly false or misleading claims.',
    },
    {
        key: 'other',
        label: 'Something else',
        description: 'A reason that is not listed. Add details if you can.',
    },
];
exports.REPORT_REASON_KEYS = exports.REPORT_REASONS.map((reason) => reason.key);
//# sourceMappingURL=report-reasons.js.map