import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AttemptItem } from './api';
import { QuestionView } from './QuestionView';

describe('QuestionView', () => {
  it('AC-007-US2-14 renders checkboxes for multiple_choice and calls onChange twice with the growing set', () => {
    const item: AttemptItem = {
      itemId: 'item-mc',
      maxMark: 3,
      questionType: 'multiple_choice',
      prompt: 'Select all Scrum artifacts.',
      options: [
        { id: 'opt-1', content: 'Product Backlog' },
        { id: 'opt-2', content: 'Sprint Backlog' },
        { id: 'opt-3', content: 'Gantt Chart' },
      ],
    };

    const onChange = vi.fn();
    const { rerender } = render(
      <QuestionView
        orderNumber={1}
        item={item}
        value={{ selectedOptionIds: [] }}
        saveStatus="idle"
        onChange={onChange}
      />,
    );

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(3);

    fireEvent.click(checkboxes[0]);
    expect(onChange).toHaveBeenNthCalledWith(1, 'item-mc', {
      selectedOptionIds: ['opt-1'],
    });

    rerender(
      <QuestionView
        orderNumber={1}
        item={item}
        value={{ selectedOptionIds: ['opt-1'] }}
        saveStatus="saved"
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getAllByRole('checkbox')[1]);
    expect(onChange).toHaveBeenNthCalledWith(2, 'item-mc', {
      selectedOptionIds: ['opt-1', 'opt-2'],
    });
  });

  it('AC-007-US2-07 renders radio buttons for single_choice and true_false and allows clearing the selection', () => {
    const singleItem: AttemptItem = {
      itemId: 'item-sc',
      maxMark: 2,
      questionType: 'single_choice',
      prompt: 'Pick one option.',
      options: [
        { id: 'opt-b', content: 'Second option first' },
        { id: 'opt-a', content: 'First option second' },
      ],
    };

    const onChange = vi.fn();
    const { rerender } = render(
      <QuestionView
        orderNumber={2}
        item={singleItem}
        value={{ selectedOptionId: null, textAnswer: null }}
        saveStatus="idle"
        onChange={onChange}
      />,
    );

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(2);
    fireEvent.click(radios[0]);
    expect(onChange).toHaveBeenCalledWith('item-sc', {
      selectedOptionId: 'opt-b',
      textAnswer: null,
    });

    rerender(
      <QuestionView
        orderNumber={2}
        item={singleItem}
        value={{ selectedOptionId: 'opt-b', textAnswer: null }}
        saveStatus="saved"
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(onChange).toHaveBeenLastCalledWith('item-sc', {
      selectedOptionId: null,
      textAnswer: null,
    });

    const tfItem: AttemptItem = {
      itemId: 'item-tf',
      maxMark: 1,
      questionType: 'true_false',
      prompt: 'HTTP is stateless.',
      options: [
        { id: 'opt-t', content: 'True' },
        { id: 'opt-f', content: 'False' },
      ],
    };

    rerender(
      <QuestionView
        orderNumber={3}
        item={tfItem}
        value={{ selectedOptionId: null, textAnswer: null }}
        saveStatus="idle"
        onChange={onChange}
      />,
    );

    expect(screen.getAllByRole('radio')).toHaveLength(2);
  });

  it('AC-007-US2-14 renders a text field for fill_blank with text change and blur callbacks', () => {
    const fillItem: AttemptItem = {
      itemId: 'item-fb',
      maxMark: 2,
      questionType: 'fill_blank',
      prompt: 'Name the normal form.',
      options: [],
    };

    const onChange = vi.fn();
    const onTextChange = vi.fn();
    const onTextBlur = vi.fn();

    render(
      <QuestionView
        orderNumber={4}
        item={fillItem}
        value={{ selectedOptionId: null, textAnswer: '' }}
        saveStatus="idle"
        onChange={onChange}
        onTextChange={onTextChange}
        onTextBlur={onTextBlur}
      />,
    );

    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('maxlength', '1000');
    fireEvent.change(input, { target: { value: '3NF' } });
    expect(onTextChange).toHaveBeenCalledWith('item-fb', '3NF');

    fireEvent.blur(input);
    expect(onTextBlur).toHaveBeenCalledWith('item-fb');
  });
});
