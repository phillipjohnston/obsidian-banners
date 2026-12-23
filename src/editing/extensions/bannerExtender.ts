import { EditorState, StateEffect, Transaction } from '@codemirror/state';
import isEqual from 'lodash/isEqual';
import { editorInfoField } from 'obsidian';
import { hasBanner, shouldDisplayBanner } from 'src/banner';
import { extractBannerDataFromState, getYamlFromDoc } from 'src/bannerData';
import bannerField from './bannerField';
import {
  assignBannerEffect,
  hasEffect,
  openNoteEffect,
  refreshEffect,
  removeBannerEffect,
  upsertBannerEffect
} from './utils';

// Get an upsert/remove effect depending if banner data should be displayed
const getEffectFromData = (state: EditorState): StateEffect<unknown> => {
  const bannerData = extractBannerDataFromState(state);
  return shouldDisplayBanner(bannerData)
    ? upsertBannerEffect.of(bannerData)
    : removeBannerEffect.of(null);
};

// Helper to check if banner data change between transactions
const didBannerDataChange = (transaction: Transaction): boolean => {
  const { docChanged, newDoc, startState } = transaction;
  if (!docChanged) return false;

  /* Reading `transaction.state` makes CodeMirror work out the whole new state an extra time, so
  only do that for the few edits that touch the frontmatter */
  if (getYamlFromDoc(startState.doc) === getYamlFromDoc(newDoc)) return false;

  const { state } = transaction;
  const prev = state.field(bannerField);
  const current = extractBannerDataFromState(state);
  return !isEqual(prev, current);
};

/* Transaction extender that essentially is in charge of sending banner-related
effects to `bannerField` */
const bannerExtender = EditorState.transactionExtender.of((transaction) => {
  const { effects } = transaction;
  const isOpen = hasEffect(effects, openNoteEffect);
  if (!isOpen && !hasEffect(effects, refreshEffect) && !didBannerDataChange(transaction)) {
    return null;
  }

  const { state } = transaction;
  const { leaf } = state.field(editorInfoField);

  // Only run on Markdown panes (skips Canvas views)
  if (leaf === undefined) return null;

  const newEffects = [];
  if (isOpen && hasBanner(leaf.id)) newEffects.push(assignBannerEffect.of(null));
  newEffects.push(getEffectFromData(state));
  return { effects: newEffects };
});

export default bannerExtender;
