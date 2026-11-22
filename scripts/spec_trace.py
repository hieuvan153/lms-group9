#!/usr/bin/env python3
"""Traceability between business rules, user stories, acceptance criteria and tests.

Reads   docs/requirements/business-rules.md   (the rules BR1..BRn)
        specs/NNN-*/spec.md                   (stories, acceptance criteria, requirements)
        specs/NNN-*/tasks.md                  (table "acceptance criterion -> tests")
Writes  specs/traceability.md

Usage:  python scripts/spec_trace.py           regenerate specs/traceability.md
        python scripts/spec_trace.py --check   fail when a rule of specs/README.md
                                               ("Traceability") is broken or the file is stale
        python scripts/spec_trace.py --tests   report, per feature, the test files named in
                                               tasks.md that do not exist and the criteria
                                               whose id no test carries; the report adds no
                                               error and specs/traceability.md is not touched.
                                               A file is looked up by its name, without folder

A criterion id written in a test file must be an id of a spec.md: that is checked by every mode.

Standard library only.
"""
from __future__ import annotations

import os
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RULES_FILE = ROOT / 'docs' / 'requirements' / 'business-rules.md'
SPECS_DIR = ROOT / 'specs'
OUTPUT = SPECS_DIR / 'traceability.md'

AC_LINE = re.compile(r'^(\d+)\. \*\*(AC-(\d{3})-US(\d+)-(\d{2}))\*\* (.*) \*\*Rules:\*\* (.*)\.$')
ANY_ITEM = re.compile(r'^\d+\. ')
STORY = re.compile(r'^### User Story (\d+) - (.*?) \(Priority: (P\d+)\)')
RULE_HEADING = re.compile(r'^### (BR\d+) (.+)$')
FR_LINE = re.compile(r'^- \*\*(FR-\d+)\*\*')
BR_ID = re.compile(r'\bBR\d+\b')
BACKLOG_STORY = re.compile(r'\bUS-\d+\.\d+\b')
TEST_PLAN_CASE = re.compile(r'\bT-\d+\.\d+-\d+\b')
TASK_ROW = re.compile(r'^\| (AC-\d{3}-US\d+-\d{2}) \| (.*?) \| (.*) \|\s*$')
AC_ID = re.compile(r'\bAC-\d{3}-US\d+-\d{2}\b')
NAMED_FILE = re.compile(r'`(?:[\w.-]+/)*([\w.-]+\.(?:ts|tsx|js|mjs|sql))`')
TEST_ROOTS = ('backend/src', 'backend/test', 'frontend/src', 'e2e', 'database/tests')
TEST_FILE = re.compile(r'(\.(spec|test|api-spec)\.(ts|tsx|js|mjs)|\.sql)$')
SKIPPED_DIRS = {'node_modules', 'dist', 'generated', 'coverage'}


@dataclass
class Rule:
    id: str
    name: str
    status: str = ''

    @property
    def in_mvp(self) -> bool:
        return self.status.startswith('MVP')

    @property
    def anchor(self) -> str:
        slug = re.sub(r'[^a-z0-9 -]', '', f'{self.id} {self.name}'.lower()).replace(' ', '-')
        return f'../docs/requirements/business-rules.md#{slug}'


@dataclass
class Criterion:
    id: str
    feature: str
    story: int
    number: int
    text: str
    rules: list[str]
    summary: str = ''
    tests: str = ''

    @property
    def test_plan_cases(self) -> list[str]:
        return TEST_PLAN_CASE.findall(self.text)


@dataclass
class Story:
    number: int
    title: str
    backlog: list[str]
    criteria: list[Criterion] = field(default_factory=list)


@dataclass
class Feature:
    id: str
    folder: str
    title: str
    header_rules: set[str] = field(default_factory=set)
    has_header: bool = False
    stories: list[Story] = field(default_factory=list)
    requirements: dict[str, list[str]] = field(default_factory=dict)

    @property
    def criteria(self) -> list[Criterion]:
        return [criterion for story in self.stories for criterion in story.criteria]


def by_number(rule_id: str) -> int:
    return int(rule_id[2:])


def read_rules() -> dict[str, Rule]:
    rules: dict[str, Rule] = {}
    current: Rule | None = None
    for line in RULES_FILE.read_text(encoding='utf-8').splitlines():
        heading = RULE_HEADING.match(line)
        if heading:
            current = Rule(heading.group(1), heading.group(2).strip())
            rules[current.id] = current
        elif current and line.startswith('**Status**:'):
            current.status = line.split(':', 1)[1].strip()
    return rules


def read_feature(folder: Path, errors: list[str]) -> Feature:
    feature_id = folder.name[:3]
    lines = (folder / 'spec.md').read_text(encoding='utf-8').splitlines()
    feature = Feature(feature_id, folder.name, lines[0].removeprefix('# Feature Specification: '))
    story: Story | None = None
    in_criteria = False
    for index, line in enumerate(lines):
        where = f'{folder.name}/spec.md:{index + 1}'
        if line.startswith('**Business rules**'):
            feature.has_header = True
            feature.header_rules = set(BR_ID.findall(line))
        heading = STORY.match(line)
        if heading:
            intro = ' '.join(lines[index + 1 : index + 4])
            story = Story(int(heading.group(1)), heading.group(2), sorted(set(BACKLOG_STORY.findall(intro))))
            feature.stories.append(story)
            in_criteria = False
            continue
        if line.startswith('#'):
            in_criteria = False
        if line.startswith('**Acceptance Scenarios**'):
            in_criteria = True
            continue
        requirement = FR_LINE.match(line)
        if requirement:
            feature.requirements[requirement.group(1)] = sorted(set(BR_ID.findall(line)), key=by_number)
        if not (in_criteria and story and ANY_ITEM.match(line)):
            continue
        match = AC_LINE.match(line)
        if not match:
            errors.append(f'{where}: an acceptance scenario must read "N. **AC-{feature_id}-US{story.number}-NN** ... **Rules:** BRx, BRy." (or "none")')
            continue
        position, ac_id, ac_feature, ac_story, ac_number, text, rules_text = match.groups()
        if ac_feature != feature_id or int(ac_story) != story.number:
            errors.append(f'{where}: {ac_id} does not belong to feature {feature_id}, story {story.number}')
        if story.criteria and int(ac_number) <= story.criteria[-1].number:
            errors.append(f'{where}: {ac_id} must have a higher number than the criterion before it')
        rules = [] if rules_text.strip() == 'none' else [part.strip() for part in rules_text.split(',')]
        if any(not re.fullmatch(r'BR\d+', rule) for rule in rules):
            errors.append(f'{where}: {ac_id} has a malformed rule list "{rules_text}"')
            rules = [rule for rule in rules if re.fullmatch(r'BR\d+', rule)]
        story.criteria.append(Criterion(ac_id, feature_id, story.number, int(ac_number), text, rules))
        del position
    read_tests(folder, feature, errors)
    return feature


def read_tests(folder: Path, feature: Feature, errors: list[str]) -> None:
    tasks = folder / 'tasks.md'
    if not tasks.exists():
        return
    criteria = {criterion.id: criterion for criterion in feature.criteria}
    for index, line in enumerate(tasks.read_text(encoding='utf-8').splitlines()):
        row = TASK_ROW.match(line)
        if not row:
            continue
        criterion = criteria.get(row.group(1))
        if not criterion:
            errors.append(f'{folder.name}/tasks.md:{index + 1}: {row.group(1)} is not a criterion of spec.md')
            continue
        criterion.summary = row.group(2).strip()
        criterion.tests = row.group(3).strip()


def validate(rules: dict[str, Rule], features: list[Feature], errors: list[str]) -> None:
    seen: dict[str, str] = {}
    for feature in features:
        for criterion in feature.criteria:
            if criterion.id in seen:
                errors.append(f'{criterion.id} is used twice ({seen[criterion.id]} and {feature.folder})')
            seen[criterion.id] = feature.folder
            for rule in criterion.rules:
                if rule not in rules:
                    errors.append(f'{criterion.id}: {rule} is not defined in business-rules.md')
                elif not rules[rule].in_mvp:
                    errors.append(f'{criterion.id}: {rule} has status "{rules[rule].status}" and cannot have criteria')
                elif feature.has_header and rule not in feature.header_rules:
                    errors.append(f'{criterion.id}: {rule} is missing from the line "**Business rules**" of {feature.folder}/spec.md')
        for requirement, cited in feature.requirements.items():
            for rule in cited:
                if rule not in rules:
                    errors.append(f'{feature.folder} {requirement}: {rule} is not defined in business-rules.md')


def read_test_files() -> tuple[set[str], dict[str, list[str]]]:
    """Names of the files under the test roots, and for each criterion id the test files that carry it."""
    names: set[str] = set()
    tagged: dict[str, list[str]] = {}
    for root in TEST_ROOTS:
        for folder, folders, files in os.walk(ROOT / root):
            folders[:] = sorted(name for name in folders if name not in SKIPPED_DIRS)
            names.update(files)
            for name in sorted(files):
                if not TEST_FILE.search(name):
                    continue
                path = Path(folder) / name
                for ac_id in sorted(set(AC_ID.findall(path.read_text(encoding='utf-8', errors='replace')))):
                    tagged.setdefault(ac_id, []).append(path.relative_to(ROOT).as_posix())
    return names, tagged


def report_tests(features: list[Feature], names: set[str], tagged: dict[str, list[str]]) -> str:
    out = ['Feature  criteria  rows naming a missing test file  criteria with their id in a test']
    for feature in features:
        missing: dict[str, list[str]] = {}
        for criterion in feature.criteria:
            for name in NAMED_FILE.findall(criterion.tests):
                if name not in names:
                    missing.setdefault(name, []).append(criterion.id)
        rows = {ac_id for ids in missing.values() for ac_id in ids}
        with_id = sum(1 for criterion in feature.criteria if criterion.id in tagged)
        out.append(f'{feature.id}      {len(feature.criteria):>8}  {len(rows):>31}  {with_id:>32}')
        for name in sorted(missing):
            out.append(f'           missing {name}: {", ".join(missing[name])}')
    return '\n'.join(out)


def cell(text: str) -> str:
    return text.replace('|', '\\|')


def render(rules: dict[str, Rule], features: list[Feature]) -> str:
    ordered = sorted(rules.values(), key=lambda rule: by_number(rule.id))
    criteria = [criterion for feature in features for criterion in feature.criteria]
    out: list[str] = [
        '# Traceability: business rules, stories, acceptance criteria, tests',
        '',
        '> Generated by `python scripts/spec_trace.py` from `docs/requirements/business-rules.md`, `specs/*/spec.md` and `specs/*/tasks.md`. Do not edit by hand: change the source and run the script again. The check `python scripts/spec_trace.py --check` runs in CI.',
        '',
        'How to use this file when a rule changes or a test fails: [`README.md`](README.md), section "Traceability".',
        '',
        f'{len(ordered)} business rules, {len(features)} features, {sum(len(f.stories) for f in features)} stories, {len(criteria)} acceptance criteria.',
        '',
        '## 1. Business rule → features, stories, acceptance criteria',
        '',
        '| Rule | Name | Status | Features | Stories | Criteria |',
        '|---|---|---|---|---|---|',
    ]
    usage: dict[str, list[Criterion]] = {rule.id: [] for rule in ordered}
    for criterion in criteria:
        for rule in criterion.rules:
            usage.setdefault(rule, []).append(criterion)
    for rule in ordered:
        used = usage[rule.id]
        used_features = sorted({criterion.feature for criterion in used})
        stories = {(criterion.feature, criterion.story) for criterion in used}
        out.append(
            f'| [{rule.id}](#{rule.id.lower()}-{slug(rule.name)}) | {rule.name} | {rule.status} | '
            f'{", ".join(used_features) or "–"} | {len(stories) or "–"} | {len(used) or "–"} |'
        )
    for rule in ordered:
        out += ['', f'### {rule.id} {rule.name}', '', f'Status: {rule.status}. Definition: [business-rules.md]({rule.anchor}).', '']
        used = usage[rule.id]
        if not used:
            out.append('No acceptance criterion depends on this rule.' if rule.in_mvp else 'Not in the MVP: no feature implements it.')
            continue
        out += ['| Feature | Story | Acceptance criteria |', '|---|---|---|']
        for feature in features:
            for story in feature.stories:
                ids = [criterion.id for criterion in story.criteria if rule.id in criterion.rules]
                if ids:
                    backlog = f' ({", ".join(story.backlog)})' if story.backlog else ''
                    out.append(f'| [{feature.folder}]({feature.folder}/spec.md) | US{story.number} {cell(story.title)}{backlog} | {", ".join(ids)} |')
        cited = [
            f'{feature.id} {", ".join(req for req, rule_ids in feature.requirements.items() if rule.id in rule_ids)}'
            for feature in features
            if any(rule.id in rule_ids for rule_ids in feature.requirements.values())
        ]
        if cited:
            out += ['', f'Functional requirements that cite {rule.id}: ' + '; '.join(cited) + '.']
    out += ['', '## 2. Acceptance criterion → rules and tests', '']
    out.append('The scenario and the tests are the row of the criterion in the table "Acceptance scenarios and their tests" of the feature\'s `tasks.md`. "Test plan" is the case of `docs/testing/` named in the criterion.')
    for feature in features:
        out += ['', f'### {feature.id} {feature.title}', '', f'[spec.md]({feature.folder}/spec.md) · [tasks.md]({feature.folder}/tasks.md)', '']
        out += ['| Criterion | Story | Rules | Scenario | Tests | Test plan |', '|---|---|---|---|---|---|']
        for story in feature.stories:
            for criterion in story.criteria:
                out.append(
                    f'| {criterion.id} | US{story.number} | {", ".join(criterion.rules) or "–"} | {cell(criterion.summary) or "–"} | '
                    f'{cell(criterion.tests) or "–"} | {", ".join(criterion.test_plan_cases) or "–"} |'
                )
    out += ['', '## 3. Gaps', '']
    untested = [criterion.id for criterion in criteria if not criterion.tests]
    out.append('Criteria without a row in the test table of their `tasks.md`: ' + (', '.join(untested) if untested else 'none') + '.')
    out.append('')
    unused = [rule.id for rule in ordered if rule.in_mvp and not usage[rule.id]]
    out.append('MVP rules without any acceptance criterion: ' + (', '.join(unused) if unused else 'none') + '.')
    out.append('')
    listed = [
        f'{feature.id}: {", ".join(sorted(feature.header_rules - {rule for c in feature.criteria for rule in c.rules}, key=by_number))}'
        for feature in features
        if feature.header_rules - {rule for c in feature.criteria for rule in c.rules}
    ]
    out.append('Rules named in the line "Business rules" of a feature that none of its criteria cites (the rule is context there, or a criterion is missing): ' + ('; '.join(listed) if listed else 'none') + '.')
    return '\n'.join(out) + '\n'


def slug(text: str) -> str:
    return re.sub(r'[^a-z0-9 -]', '', text.lower()).replace(' ', '-')


def main() -> int:
    check = '--check' in sys.argv[1:]
    tests = '--tests' in sys.argv[1:]
    errors: list[str] = []
    rules = read_rules()
    if not rules:
        errors.append(f'no rule found in {RULES_FILE.relative_to(ROOT)}')
    features = [read_feature(folder, errors) for folder in sorted(SPECS_DIR.glob('[0-9][0-9][0-9]-*')) if (folder / 'spec.md').exists()]
    validate(rules, features, errors)
    names, tagged = read_test_files()
    known = {criterion.id for feature in features for criterion in feature.criteria}
    for ac_id in sorted(set(tagged) - known):
        errors.append(f'{", ".join(tagged[ac_id])}: {ac_id} is not a criterion of any spec.md')
    text = render(rules, features)
    if tests:
        print(report_tests(features, names, tagged))
    elif check:
        current = OUTPUT.read_text(encoding='utf-8').replace('\r\n', '\n') if OUTPUT.exists() else ''
        if current != text:
            errors.append('specs/traceability.md is out of date: run "python scripts/spec_trace.py" and commit the result')
    else:
        OUTPUT.write_text(text, encoding='utf-8', newline='\n')
    for error in errors:
        print(f'error: {error}', file=sys.stderr)
    total = sum(len(feature.criteria) for feature in features)
    print(f'{len(rules)} rules, {len(features)} features, {total} acceptance criteria, {len(errors)} errors')
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
