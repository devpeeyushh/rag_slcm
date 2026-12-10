import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MarkdownContent } from '@/components/chat';
import {
  parseSanitizedMarkdown,
  sanitizeUrl,
} from '@/utils/sanitizeMarkdown';

describe('Sanitized Markdown Renderer', () => {
  it('strips dangerous HTML tags, scripts, and event handlers', () => {
    const payload = [
      'Policy **rule** applies.',
      '<script>alert("xss")</script>',
      '<img src="x" onerror="alert(1)" />',
      '<iframe src="https://evil.example"></iframe>',
    ].join('\n');

    const { container } = render(<MarkdownContent content={payload} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByText(/Policy/i)).toBeInTheDocument();
    expect(screen.getByText('rule')).toBeInTheDocument();
  });

  it('rejects javascript: and data: URLs while allowing safe https and relative links', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeUrl('https://example.edu/policies')).toBe(
      'https://example.edu/policies',
    );
    expect(sanitizeUrl('/policies/POL-ACD-104.html')).toBe(
      '/policies/POL-ACD-104.html',
    );

    const blocks = parseSanitizedMarkdown(
      'See [Bad Link](javascript:alert(1)) and [Good Link](/policies/POL-ACD-104.html).',
    );
    render(
      <MarkdownContent content="See [Bad Link](javascript:alert(1)) and [Good Link](/policies/POL-ACD-104.html)." />,
    );
    expect(blocks).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'Bad Link' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Good Link' })).toHaveAttribute(
      'href',
      '/policies/POL-ACD-104.html',
    );
  });
});
