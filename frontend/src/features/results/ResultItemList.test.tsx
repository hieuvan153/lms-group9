import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/render';
import type { ResultItem } from './api';
import { ResultItemList } from './ResultItemList';

// The items of the example of the quickstart (part A step 3 and part E), in the lecturer's order.
// `lecturerItems` carries every field of the contract; the student's levels are cut from it below,
// as the API cuts them ("A field above the student's level is absent from the object").
const lecturerItems: ResultItem[] = [
  {
    assessmentItemId: 'item-1',
    position: 1,
    maxMark: 4,
    questionType: 'single_choice',
    prompt: 'Which model delivers the product in small steps?',
    options: [
      { position: 1, content: 'Waterfall' },
      { position: 2, content: 'Incremental development' },
      { position: 3, content: 'Big bang' },
    ],
    response: { selectedPosition: 2, textAnswer: null },
    awardedMark: 4,
    correctPosition: 2,
    acceptedAnswers: [],
    feedback: null,
    markingVersionNo: 1,
  },
  {
    assessmentItemId: 'item-2',
    position: 2,
    maxMark: 3,
    questionType: 'true_false',
    prompt: 'A product backlog is closed once the first sprint starts.',
    options: [
      { position: 1, content: 'True' },
      { position: 2, content: 'False' },
    ],
    response: { selectedPosition: 2, textAnswer: null },
    awardedMark: 0,
    correctPosition: 1,
    acceptedAnswers: [],
    feedback: 'The backlog keeps changing during the project.',
    markingVersionNo: 1,
  },
  {
    assessmentItemId: 'item-3',
    position: 3,
    maxMark: 5,
    questionType: 'fill_blank',
    prompt: 'Name the short daily meeting of a Scrum team.',
    options: [],
    response: { selectedPosition: null, textAnswer: 'daily' },
    awardedMark: 0,
    correctPosition: null,
    acceptedAnswers: ['scrum', 'stand-up', 'standup'],
    feedback: null,
    markingVersionNo: 1,
  },
  {
    assessmentItemId: 'item-4',
    position: 4,
    maxMark: 2,
    questionType: 'single_choice',
    prompt: 'Which artefact lists the work of one sprint?',
    options: [
      { position: 1, content: 'Sprint backlog' },
      { position: 2, content: 'Gantt chart' },
    ],
    response: { selectedPosition: null, textAnswer: null },
    awardedMark: 0,
    correctPosition: 1,
    acceptedAnswers: [],
    feedback: null,
    markingVersionNo: 1,
  },
];

/** Level Responses: the text of the question, its options and the student's answer; no key, no mark. */
const responsesItems: ResultItem[] = lecturerItems.map(
  ({
    assessmentItemId,
    position,
    maxMark,
    questionType,
    prompt,
    options,
    response,
  }): ResultItem => ({
    assessmentItemId,
    position,
    maxMark,
    questionType,
    prompt,
    options,
    response,
  }),
);

/** Text of the line that names the key of a question: the nearest block around "Correct answer". */
function keyLines(): string[] {
  return screen
    .getAllByText(/Correct answer/)
    .map((label) => (label.closest('div, li, p, dd') ?? label).textContent ?? '');
}

/** The options that carry the visible tag, by the name of their control. */
function taggedOptions(tag: string): string[] {
  return screen
    .getAllByText(tag)
    .map((node) => node.closest('li')?.querySelector('label')?.textContent ?? '');
}

describe('ResultItemList', () => {
  describe('lecturer mode', () => {
    it('AC-009-US1-06 prints the questions and the options in the order of the arrays, numbered', () => {
      renderWithProviders(<ResultItemList items={lecturerItems} mode="lecturer" />);

      const heads = screen.getAllByText(/^Question \d/).map((node) => node.textContent);
      expect(heads).toEqual([
        'Question 1 · max 4',
        'Question 2 · max 3',
        'Question 3 · max 5',
        'Question 4 · max 2',
      ]);
      const waterfall = screen.getByRole('radio', { name: 'Waterfall' });
      const incremental = screen.getByRole('radio', { name: 'Incremental development' });
      const bigBang = screen.getByRole('radio', { name: 'Big bang' });
      expect(waterfall.compareDocumentPosition(incremental)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(incremental.compareDocumentPosition(bigBang)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it("AC-009-US1-06 marks the option at selectedPosition as the student's choice and no other", () => {
      renderWithProviders(<ResultItemList items={lecturerItems} mode="lecturer" />);

      expect(screen.getByRole('radio', { name: 'Incremental development' })).toBeChecked();
      expect(screen.getByRole('radio', { name: 'Waterfall' })).not.toBeChecked();
      expect(screen.getByRole('radio', { name: 'Big bang' })).not.toBeChecked();
      expect(screen.getByRole('radio', { name: 'False' })).toBeChecked();
      expect(screen.getByRole('radio', { name: 'True' })).not.toBeChecked();
      expect(screen.getByRole('radio', { name: 'Gantt chart' })).not.toBeChecked();
      expect(screen.getByRole('radio', { name: 'Sprint backlog' })).not.toBeChecked();
    });

    it("labels the chosen option for the lecturer as the student's answer", () => {
      renderWithProviders(<ResultItemList items={lecturerItems} mode="lecturer" />);

      expect(taggedOptions("Student's answer")).toEqual(['Incremental development', 'False']);
    });

    it('AC-009-US1-06 prints the typed answer and "No answer" when both answer fields are null', () => {
      renderWithProviders(<ResultItemList items={lecturerItems} mode="lecturer" />);

      expect(screen.getByText('daily')).toBeInTheDocument();
      expect(screen.getAllByText('No answer')).toHaveLength(1);
    });

    it('AC-009-US1-06 prints the correct option or the accepted answers, the mark and the explanation', () => {
      renderWithProviders(<ResultItemList items={lecturerItems} mode="lecturer" />);

      const lines = keyLines();
      expect(lines.some((line) => /Incremental development/.test(line))).toBe(true);
      expect(lines.some((line) => /True/.test(line))).toBe(true);
      expect(lines.some((line) => /Sprint backlog/.test(line))).toBe(true);
      expect(lines.some((line) => /scrum/.test(line) && /stand-up/.test(line))).toBe(true);
      expect(lines.some((line) => /standup/.test(line))).toBe(true);

      expect(screen.getByText(/4 \/ 4/)).toBeInTheDocument();
      expect(screen.getByText(/0 \/ 3/)).toBeInTheDocument();
      expect(screen.getByText(/0 \/ 5/)).toBeInTheDocument();
      expect(screen.getByText(/0 \/ 2/)).toBeInTheDocument();
      expect(
        screen.getByText(/The backlog keeps changing during the project\./),
      ).toBeInTheDocument();
    });
  });

  describe('student mode', () => {
    it.each(['responses', 'answers'] as const)('labels the chosen option at level %s', (level) => {
      renderWithProviders(<ResultItemList items={responsesItems} mode="student" level={level} />);

      expect(taggedOptions('Your answer')).toEqual(['Incremental development', 'False']);
    });

    it("AC-009-US5-01 level responses shows the text, the options and the student's choice, and no key or mark", () => {
      renderWithProviders(
        <ResultItemList items={responsesItems} mode="student" level="responses" />,
      );

      expect(
        screen.getByText('Which model delivers the product in small steps?'),
      ).toBeInTheDocument();
      expect(screen.getByText('Name the short daily meeting of a Scrum team.')).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Incremental development' })).toBeChecked();
      expect(screen.getByRole('radio', { name: 'Waterfall' })).not.toBeChecked();
      expect(screen.getByRole('radio', { name: 'False' })).toBeChecked();
      expect(screen.getByText('daily')).toBeInTheDocument();
      expect(screen.getByText('No answer')).toBeInTheDocument();

      expect(screen.queryByText(/Correct answer/)).not.toBeInTheDocument();
      expect(screen.queryByText(/\d \/ \d/)).not.toBeInTheDocument();
      expect(screen.queryByText(/The backlog keeps changing/)).not.toBeInTheDocument();
      expect(screen.queryByText(/stand-up/)).not.toBeInTheDocument();
    });

    it('AC-009-US5-02 level answers adds the correct option or accepted answers, the mark and the explanation', () => {
      // Level Answers is the lecturer's item without `markingVersionNo` (lecturer only).
      const answersItems: ResultItem[] = lecturerItems.map((item) => {
        const answersItem = { ...item };
        delete answersItem.markingVersionNo;
        return answersItem;
      });
      renderWithProviders(<ResultItemList items={answersItems} mode="student" level="answers" />);

      expect(screen.getByRole('radio', { name: 'Incremental development' })).toBeChecked();
      expect(screen.getByText('daily')).toBeInTheDocument();

      const lines = keyLines();
      expect(lines.some((line) => /Incremental development/.test(line))).toBe(true);
      expect(lines.some((line) => /True/.test(line))).toBe(true);
      expect(lines.some((line) => /scrum/.test(line) && /stand-up/.test(line))).toBe(true);
      expect(screen.getByText(/4 \/ 4/)).toBeInTheDocument();
      expect(screen.getByText(/0 \/ 3/)).toBeInTheDocument();
      expect(
        screen.getByText(/The backlog keeps changing during the project\./),
      ).toBeInTheDocument();
    });
  });

  describe('student mode guard: nothing beyond the level is shown, even if the API sends it', () => {
    // `lecturerItems` carries every field, as an API that forgot to cut them would send.
    it('AC-009-US3-06 level marks: the numbers and maxima only, no text, option, answer, key, mark or explanation', () => {
      renderWithProviders(<ResultItemList items={lecturerItems} mode="student" level="marks" />);

      expect(screen.getAllByText(/^Question \d/)).toHaveLength(4);
      expect(screen.queryByText(/small steps/)).not.toBeInTheDocument();
      expect(screen.queryByText(/daily/)).not.toBeInTheDocument();
      expect(screen.queryAllByRole('radio')).toHaveLength(0);
      expect(screen.queryByText('No answer')).not.toBeInTheDocument();
      expect(screen.queryByText(/Correct answer/)).not.toBeInTheDocument();
      expect(screen.queryByText('Correct')).not.toBeInTheDocument();
      expect(screen.queryByText(/\d \/ \d/)).not.toBeInTheDocument();
      expect(screen.queryByText(/The backlog keeps changing/)).not.toBeInTheDocument();
    });

    it('AC-009-US5-01 level responses: the text and the answer, but no key, mark per question or explanation', () => {
      renderWithProviders(
        <ResultItemList items={lecturerItems} mode="student" level="responses" />,
      );

      expect(
        screen.getByText('Which model delivers the product in small steps?'),
      ).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Incremental development' })).toBeChecked();
      expect(screen.queryByText(/Correct answer/)).not.toBeInTheDocument();
      expect(screen.queryByText('Correct')).not.toBeInTheDocument();
      expect(screen.queryByText(/\d \/ \d/)).not.toBeInTheDocument();
      expect(screen.queryByText(/The backlog keeps changing/)).not.toBeInTheDocument();
      expect(screen.queryByText(/stand-up/)).not.toBeInTheDocument();
    });

    it('AC-009-US5-01 without a level the student sees the level marks', () => {
      renderWithProviders(<ResultItemList items={lecturerItems} mode="student" />);

      expect(screen.queryByText(/small steps/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Correct answer/)).not.toBeInTheDocument();
    });
  });

  describe('multiple answers', () => {
    // Four options, the 2nd and 3rd are correct; the student ticked the 1st and the 2nd.
    const multipleItem: ResultItem = {
      assessmentItemId: 'item-5',
      position: 1,
      maxMark: 3,
      questionType: 'multiple_choice',
      prompt: 'Which of these are Scrum events?',
      options: [
        { position: 1, content: 'Gantt review' },
        { position: 2, content: 'Sprint planning' },
        { position: 3, content: 'Daily scrum' },
        { position: 4, content: 'Change board' },
      ],
      response: { selectedPosition: null, textAnswer: null, selectedPositions: [1, 2] },
      awardedMark: 0,
      correctPosition: null,
      correctPositions: [2, 3],
      acceptedAnswers: [],
      feedback: null,
      markingVersionNo: 1,
    };

    it('AC-009-US1-10 lecturer: check boxes, every ticked option checked, every correct option marked', () => {
      renderWithProviders(<ResultItemList items={[multipleItem]} mode="lecturer" />);

      expect(screen.queryAllByRole('radio')).toHaveLength(0);
      expect(screen.getAllByRole('checkbox')).toHaveLength(4);
      expect(screen.getByRole('checkbox', { name: 'Gantt review' })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Sprint planning' })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Daily scrum' })).not.toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Change board' })).not.toBeChecked();
      expect(screen.getAllByText('Correct')).toHaveLength(2);
      const lines = keyLines();
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatch(/Sprint planning/);
      expect(lines[0]).toMatch(/Daily scrum/);
      expect(screen.getByText(/0 \/ 3/)).toBeInTheDocument();
    });

    it('AC-009-US1-10 an empty selection prints "No answer" and checks nothing', () => {
      const none: ResultItem = {
        ...multipleItem,
        response: { selectedPosition: null, textAnswer: null, selectedPositions: [] },
      };
      renderWithProviders(<ResultItemList items={[none]} mode="lecturer" />);

      expect(screen.getByText('No answer')).toBeInTheDocument();
      for (const box of screen.getAllByRole('checkbox')) {
        expect(box).not.toBeChecked();
      }
    });

    it('AC-009-US5-10 student at level responses: check boxes with the ticked options, no key', () => {
      const responses: ResultItem = {
        assessmentItemId: multipleItem.assessmentItemId,
        position: multipleItem.position,
        maxMark: multipleItem.maxMark,
        questionType: multipleItem.questionType,
        prompt: multipleItem.prompt,
        options: multipleItem.options,
        response: multipleItem.response,
      };
      renderWithProviders(<ResultItemList items={[responses]} mode="student" level="responses" />);

      expect(screen.getByRole('checkbox', { name: 'Gantt review' })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Sprint planning' })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Daily scrum' })).not.toBeChecked();
      expect(screen.queryByText('Correct')).not.toBeInTheDocument();
      expect(screen.queryByText(/Correct answer/)).not.toBeInTheDocument();
      expect(screen.queryByText(/\d \/ \d/)).not.toBeInTheDocument();
    });

    it('AC-009-US5-10 student at level answers: the correct options are marked', () => {
      const answers: ResultItem = { ...multipleItem };
      delete answers.markingVersionNo;
      renderWithProviders(<ResultItemList items={[answers]} mode="student" level="answers" />);

      expect(screen.getAllByText('Correct')).toHaveLength(2);
      expect(keyLines()[0]).toMatch(/Sprint planning, Daily scrum/);
    });
  });
});
