// ── Turn orchestration for voice/text loop ──────────────────────────────────

import {
  normalizeTurnOutput,
  validateTurnOutput,
  normalizeSummaryOutput,
  validateSummaryOutput,
} from '../domain/contracts.js';

function nowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export function createTurnOrchestrator({ machine, sendMessage, parseResponse }) {
  async function runTurn(userText, onChunk) {
    const startedAt = nowMs();

    if (machine?.can?.('build_turn_request')) {
      machine.transition('build_turn_request', { userText });
    }

    let rawText = '';

    try {
      await sendMessage(userText, (chunk, accumulated) => {
        rawText = accumulated;
        if (onChunk) onChunk(chunk, accumulated);
      });

      if (machine?.can?.('llm_json_received')) {
        machine.transition('llm_json_received');
      }

      const parsed = parseResponse(rawText);
      const normalized = normalizeTurnOutput(parsed);
      const validation = validateTurnOutput(normalized);

      if (machine?.can?.(validation.ok ? 'schema_ok' : 'schema_repaired')) {
        machine.transition(validation.ok ? 'schema_ok' : 'schema_repaired', {
          errors: validation.errors,
        });
      }

      return {
        output: normalized,
        validation,
        rawText,
        turnLatencyMs: Math.round(nowMs() - startedAt),
      };
    } catch (error) {
      if (machine?.can?.('llm_fail')) {
        machine.transition('llm_fail', { message: error?.message || 'Unknown LLM error' });
      }
      throw error;
    }
  }

  async function runSummary(generateSummaryFn) {
    try {
      const rawSummary = await generateSummaryFn();
      const normalized = normalizeSummaryOutput(rawSummary || {});
      const validation = validateSummaryOutput(normalized);

      if (machine?.can?.(validation.ok ? 'summary_done' : 'summary_fail')) {
        machine.transition(validation.ok ? 'summary_done' : 'summary_fail', {
          errors: validation.errors,
        });
      }

      return {
        summary: normalized,
        validation,
      };
    } catch (error) {
      if (machine?.can?.('summary_fail')) {
        machine.transition('summary_fail', { message: error?.message || 'Summary generation failed' });
      }
      throw error;
    }
  }

  function markPersistDone(payload) {
    if (machine?.can?.('persist_done')) {
      machine.transition('persist_done', payload || null);
    }
  }

  return {
    runTurn,
    runSummary,
    markPersistDone,
  };
}