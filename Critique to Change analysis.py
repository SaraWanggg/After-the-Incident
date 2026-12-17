"""Run with: marimo edit analysis.py"""

import marimo

__generated_with = "0.17.6"
app = marimo.App(width="medium")


@app.cell
def _():
    import marimo as mo
    import pandas as pd
    import os
    from pathlib import Path
    return Path, mo, pd, os


@app.cell
def _(mo):
    mo.md("""
    This notebook compares the organizational responses documented in two AI Fairness Database exports. Each observation is a case record. The same technology can appear in several records when the jurisdiction, intervention, or requested remedy differs.
    """)
    return


@app.cell
def _(Path, pd, os):
    folder = "data"
    groups = ["Change", "No meaningful change"]
    cases = pd.concat([
        pd.read_csv(os.path.join(folder, filename), keep_default_na=False).assign(Group=group)
        for filename, group in zip(["AI Fairness Database - Critique → Change.csv", "AI Fairness Database - Critique → No Meaningful Change.csv"], groups)
    ], ignore_index=True)
    cases = cases.loc[:, ~cases.columns.str.startswith("Unnamed:")]
    assert cases["Case ID"].is_unique and cases["Case ID"].str.strip().ne("").all()
    totals = cases.groupby("Group").size().reindex(groups)
    return cases, groups, totals


@app.cell
def _(cases, mo, totals):
    mo.md(f"""
    ## Which outcomes are represented?

    Of the **{len(cases)} records**, **{totals.iloc[0]}** come from the change file ({totals.iloc[0]/len(cases):.1%}) and **{totals.iloc[1]}** come from the no-meaningful-change file ({totals.iloc[1]/len(cases):.1%}). The exports were assembled by outcome. These shares describe the collection and cannot estimate the probability that a new critique will succeed.
    """)
    return


@app.cell
def _(cases, groups, mo, pd, totals):
    # Search only the intervention and actor fields, where the critique is described.
    descriptions = cases["Trigger / Intervention"] + " " + cases["Initiating Actor(s)"]
    patterns = {
        "Legal or regulatory terms": r"\b(?:courts?|lawsuits?|litigation|judges?|regulat\w*|attorneys? general|settlements?|legal|judicial)\b",
        "Research or audit terms": r"\b(?:research\w*|audit\w*|academi\w*|scholars?|stud(?:y|ies))\b",
        "Civil society or advocacy terms": r"\b(?:advoca\w*|civil society|civil rights|coalition\w*|activis\w*|unions?)\b",
        "User or media terms": r"\b(?:users?|journalis\w*|media|reporters?|press|consumers?)\b",
    }
    matches = pd.DataFrame({label: descriptions.str.contains(pattern, case=False, regex=True)
                            for label, pattern in patterns.items()})
    counts = matches.groupby(cases["Group"]).sum().T.reindex(columns=groups)
    summary = pd.DataFrame({group: [f"{n} / {totals[group]} ({n/totals[group]:.0%})"
                                     for n in counts[group]] for group in groups}, index=counts.index)
    mo.vstack([mo.md("## How was critique initiated?"), mo.md(
        "The table counts records mentioning each set of terms in the initiating-actor or intervention field. "
        "Categories overlap. Wording varies, so a missing match can also reflect how the case was recorded."
    ), mo.ui.table(summary.rename_axis("Terms mentioned").reset_index(), selection=None),
        mo.accordion({"Exact matching rules": mo.ui.table(pd.DataFrame(patterns.items(), columns=["Category", "Pattern"]), selection=None)})])
    return (counts,)


@app.cell
def _(counts, groups, mo, totals):
    _legal = counts.loc["Legal or regulatory terms"]
    mo.md(f"""**Interpretation.** Legal or regulatory terms appear in {_legal[groups[0]]} of {totals.iloc[0]} change records and {_legal[groups[1]]} of {totals.iloc[1]} no-meaningful-change records. Both groups contain legal challenges. To explain a particular outcome, the case evidence must establish what remedy the challenge sought, who could implement it, and whether anyone verified implementation.""")
    return


@app.cell
def _(mo):
    field = mo.ui.dropdown(options=["Level of Change", "Outcome Type", "Domain", "Scale", "Evidence Type", "Independent vs. Self-Reported"], value="Level of Change", label="Compare recorded categories")
    mo.vstack([mo.md("## What changed, and what evidence supports it?"), field])
    return (field,)


@app.cell
def _(cases, field, groups, mo, pd):
    _labels = cases[field.value].str.strip().replace("", "(blank)")
    _tab = pd.crosstab(_labels, cases["Group"]).reindex(columns=groups, fill_value=0)
    _tab["Total"] = _tab.sum(axis=1)
    mo.ui.table(_tab.sort_values("Total", ascending=False).reset_index(), selection=None)
    return


@app.cell
def _(mo):
    mo.md("""
    ## Conclusions from the case evidence

    **The requested remedy determines what counts as change.** Chicago decommissioned ShotSpotter in September 2024 (PAI-031). In New York, the comptroller requested an evaluation before contract renewal, and the NYPD explicitly rejected that condition (DAI-014). The department accepted other recommendations. The comparison shows why an agency can respond to criticism while leaving the specific demand unresolved.

    **Implementation and public benefit require different evidence.** The Meta housing-ad case documents changes to delivery policies and technology after a DOJ settlement (PAI-002). The record leaves equal access to housing unmeasured. In the commercial gender-classification case (PAI-016), an independent follow-up measured lower benchmark errors, with the largest subgroup improvements for darker-skinned women. That supports a claim about performance on the benchmark. The downstream effects on people exposed to these systems remain unknown.

    **The two outcome groups contain borderline cases.** The change file includes the Apple Card investigation (PAI-003), which the record describes as procedural change with no meaningful change at the systemic level. A sensitivity check that moved this single record to the other group would shift the split from 62/24 to 61/25. A future comparison should specify the level of the requested remedy and distinguish explicit rejection, documented continued use, and cases awaiting verification.

    **Overall**, the records support a sequence of narrower questions. Did the organization acknowledge the critique? Did it implement the requested change? Did the change improve outcomes for affected people? The database offers concrete evidence for different stages in different cases. Its outcome-based selection, overlapping incidents, and uneven follow-up limit causal claims about which kinds of critics are most effective.
    """)
    return


@app.cell
def _(cases, mo):
    mo.vstack([mo.md("## Inspect the underlying cases"), mo.ui.table(cases[[
        "Case ID", "Case Title", "Group", "Trigger / Intervention", "Initiating Actor(s)",
        "Organizational Response", "What Changed", "Outcome Type", "Evidence-Supported Claim",
        "Primary Source", "Additional / Follow-up Sources", "Limitations"
    ]], selection=None, page_size=8)])
    return


@app.cell
def _():
    return


@app.cell
def _(mo):
    mo.md("""
    # Matched critiques across seven dimensions

    Which AI critiques look similar before the organization responds, and which receive different responses? Each case has seven coded characteristics. Change status comes directly from its source CSV. Response type describes the responsible organization's recorded action. Both outcomes are withheld from the similarity calculation.

    Each dimension has equal weight. Within a dimension, cosine similarity compares the sets of assigned labels. An exact match scores 1, disjoint sets score 0, and partial overlap receives partial credit. For example, an NGO acting alone versus an NGO and a journalist scores 0.707 on critic type. A single shared sector cannot outweigh the other six dimensions. These are categorical cosine scores, not text embeddings or estimated probabilities.
    """)
    return


@app.cell
def _(cases):
    def compare_profiles(cases, coding):
        from itertools import combinations
        from math import sqrt
        import pandas as pd

        dimensions = ["Industry / Sector", "Organization Type", "AI Technology", "AI Application",
                      "Critic Type", "Criticism Channel", "Criticized Theme"]
        fields = dimensions + ["Response Type"]
        rows = []
        for line in coding.strip().splitlines():
            short_id, *values = line.split("|")
            if len(values) != len(fields):
                raise ValueError(f"Invalid coding row: {short_id}")
            case_id = ("PAI" if short_id[0] == "P" else "DAI") + f"-{int(short_id[1:]):03d}"
            rows.append({"Case ID":case_id, **dict(zip(fields,values))})
        profiles = pd.DataFrame(rows)
        if set(cases["Case ID"]) != set(profiles["Case ID"]):
            raise ValueError("Case IDs have changed. Review the dimensional codes before running the comparison.")
        profiles = profiles.merge(cases, on="Case ID", validate="one_to_one")
        profiles["Change Status"] = profiles["Group"].map({"Change":"Changed","No meaningful change":"No Meaningful Change"})
        assert profiles["Change Status"].notna().all()
        def labels(value):
            return frozenset(value.split(",")) if value else frozenset()
        def score(a,b):
            return len(a & b)/sqrt(len(a)*len(b)) if a and b else None
        items = profiles.set_index("Case ID").to_dict("index")
        tokens = {case:{field:labels(row[field]) for field in fields} for case,row in items.items()}
        pairs = []
        for a,b in combinations(items,2):
            arow,brow=items[a],items[b]
            scores = {field:score(tokens[a][field],tokens[b][field]) for field in dimensions}
            observed = [x for x in scores.values() if x is not None]
            ra,rb=tokens[a]["Response Type"],tokens[b]["Response Type"]
            relationship = ("Unknown" if not (ra and rb) else "Identical" if ra==rb else
                            "Partly overlapping" if ra & rb else "Disjoint")
            pairs.append({"Case A":a,"Case B":b,"Title A":arow["Case Title"],"Title B":brow["Case Title"],
                          "Similarity":sum(observed)/len(observed),"Dimensions scored":len(observed),
                          "Different status":arow["Change Status"]!=brow["Change Status"],
                          "Status A":arow["Change Status"],"Status B":brow["Change Status"],
                          "Response A":arow["Response Type"],"Response B":brow["Response Type"],
                          "Response comparison":relationship,**scores})
        return dimensions,profiles,pd.DataFrame(pairs).sort_values(["Similarity","Case A","Case B"],ascending=[False,True,True]).reset_index(drop=True)
    coding = """P01|Social Media|Private Company|Image Analysis|Image Cropping|User|Public Campaign|Racial Bias,Gender Bias|Feature Restriction
    P02|Housing|Private Company|Ad Optimization|Ad Delivery|Regulator|Lawsuit|Racial Bias,Exclusion|Model Update,Policy Change
    P03|Finance|Private Company|Credit Scoring|Credit Decisions|User|Social Media,Regulatory Investigation|Gender Bias|Individual Redress,Public Defense
    P04|Employment|Private Company|Applicant Scoring|Hiring||Internal Review|Gender Bias|System Withdrawal
    P05|Social Media|Private Company|Recommendation|Content Recommendation|Regulator|Regulatory Investigation|Information Quality,Safety|Commitment
    P06|Public Welfare|Government|Risk Scoring|Fraud Detection|Journalist,NGO,Regulator|News Media,Public Campaign,Regulatory Investigation|Gender Bias,Discriminatory Targeting|System Suspension
    P07|Public Welfare|Government|Risk Scoring|Fraud Detection|NGO,Union|Lawsuit,Public Campaign|Privacy,Discriminatory Targeting|System Withdrawal
    P08|Education|Government|Statistical Grading|Exam Grading|User,Advocate|Public Campaign|Accuracy,Exclusion|Policy Change
    P09|Consumer Technology|Private Company|Generative AI|Conversational Assistance|Regulator|Regulatory Investigation|Privacy,Safety|Policy Change,Product Redesign
    P10|Law Enforcement|Government|Facial Recognition|Person Identification|NGO|Lawsuit|Privacy,Accountability|System Suspension
    P11|Public Welfare|Government|Risk Scoring|Fraud Detection|Journalist,User,Regulator|News Media,Regulatory Investigation|Discriminatory Targeting|System Suspension,Commitment
    P12|Housing|Private Company|Risk Scoring|Tenant Screening|User,NGO,Regulator|Lawsuit|Racial Bias,Exclusion|Settlement,Policy Change
    P13|Law Enforcement|Government|Facial Recognition|Person Identification|User,NGO|Lawsuit|Racial Bias,Accuracy|Policy Change,Settlement
    P14|Consumer Technology|Private Company|Conversational AI|Conversational Assistance|User,Journalist,Advocate|Social Media,News Media|Discriminatory Content,Privacy|System Suspension,Product Redesign
    P15|Consumer Technology|Private Company|Machine Translation|Translation|Academic,User|Research Publication,Public Criticism|Gender Bias|Model Update,Product Redesign
    P16|Technology Services|Private Company|Face Classification|Demographic Classification|Academic,NGO|Research Publication|Gender Bias,Racial Bias,Accuracy|Model Update
    P17|Healthcare|Private Company|Risk Scoring|Care Allocation|Academic|Research Publication|Racial Bias,Exclusion|Review or Testing
    P18|Law Enforcement|Government|Predictive Policing|Patrol Targeting|Advocate,Academic|Public Campaign|Racial Bias,Discriminatory Targeting|System Withdrawal
    P19|Child Welfare|Government|Risk Scoring|Child Welfare Screening|Journalist,Advocate|News Media,Public Criticism|Racial Bias,Discriminatory Targeting|System Withdrawal
    P20|Consumer Technology|Private Company|Image Classification|Photo Labeling|User,Journalist|Social Media,News Media|Racial Bias,Discriminatory Content|Feature Restriction
    P21|Employment,Housing|Private Company|Ad Targeting|Ad Delivery|NGO,Union,User|Formal Complaint,Lawsuit|Gender Bias,Age Bias,Exclusion|Feature Restriction,Policy Change,Settlement
    P22|Consumer Technology|Private Company|Predictive Text|Text Completion||Internal Review|Gender Bias|Feature Restriction
    P23|Consumer Technology|Private Company|Voice Assistant|Conversational Assistance|Journalist,International Organization,Advocate|News Media,Research Publication,Public Campaign|Gender Bias,Safety|Product Redesign
    P24|Consumer Technology|Private Company|Generative AI|Content Generation|Public Prosecutor|Lawsuit|Privacy,Gender-Based Abuse,Safety|Settlement
    P25|Retail|Private Company|Facial Recognition|Person Identification|Regulator,User|Regulatory Investigation|Racial Bias,Accuracy|Policy Change
    P26|Consumer Technology|Private Company|Facial Recognition|Photo Identification|Regulator|Formal Complaint,Regulatory Investigation|Privacy|Commitment,Policy Change
    P27|Employment|Private Company|Rules-Based Screening|Hiring|User,Regulator|Formal Complaint,Lawsuit|Age Bias,Gender Bias,Exclusion|Policy Change,Settlement
    P28|Employment|Private Company|Video Assessment|Hiring|NGO,Academic,User|Formal Complaint,Public Criticism|Privacy,Discriminatory Targeting,Accuracy|Feature Restriction
    P29|Immigration|Government|Automated Routing|Visa Screening|NGO|Lawsuit|Discriminatory Targeting,Accountability|System Withdrawal
    P30|Education|Government|Statistical Scoring|Performance Evaluation|User,Union|Lawsuit|Accountability,Exclusion|Policy Change,Settlement
    P31|Law Enforcement|Government|Acoustic Detection|Gunshot Detection|Oversight Body,Advocate|Official Audit,Public Campaign|Accuracy,Accountability|System Withdrawal
    P32|Law Enforcement|Government|Predictive Policing|Patrol Targeting|NGO,Advocate|Public Campaign|Racial Bias,Discriminatory Targeting|Policy Change
    P33|Consumer Technology|Private Company|Conversational AI|Conversational Assistance|User,Journalist|Social Media,News Media|Discriminatory Content,Safety|System Withdrawal
    P34|Consumer Technology|Private Company|Generative AI|Content Generation|User,Journalist|Public Criticism,News Media|Accuracy,Discriminatory Content|Feature Restriction
    P35|Consumer Technology|Private Company|Search and Retrieval|Personal Search|Researcher,User|Public Criticism|Privacy,Safety|Product Redesign
    P36|Workplace Technology|Private Company|Generative AI|Meeting Assistance|User,Advocate|Public Criticism|Privacy|Policy Change
    P37|News Media|Private Company|Generative AI|News Summarization|Journalist,NGO|Formal Complaint,News Media|Accuracy|Feature Restriction
    P38|Consumer Technology|Private Company|Generative AI|Conversational Assistance|User|User Feedback|Safety,Information Quality|Model Update
    P39|Travel|Private Company|Chatbot|Customer Service|User|Formal Complaint,Lawsuit|Accuracy,Financial Harm|Public Defense
    P40|Technology Services|Private Company|Facial Recognition|Person Identification|Advocate,Researcher|Public Campaign|Privacy,Racial Bias|System Withdrawal
    P41|Law Enforcement|Private Company|Facial Recognition|Person Identification|NGO,Researcher|Public Campaign,Open Letter|Racial Bias,Privacy|Feature Restriction
    P42|Social Media|Private Company|Facial Recognition|Photo Identification|User,Advocate|Lawsuit|Privacy|Settlement,System Withdrawal
    P43|Consumer Technology|Independent Developer|Generative AI|Content Generation|Journalist,Public Users|News Media,Public Criticism|Privacy,Gender-Based Abuse|System Withdrawal
    P44|Research|University|Training Dataset|Image Classification|Academic|Research Publication|Privacy,Racial Bias,Gender Bias|System Withdrawal
    P45|Research|University|Training Dataset|Image Classification|Academic,Public Users|Public Campaign,Research Publication|Racial Bias,Gender Bias,Discriminatory Content|Data Modification
    P46|Consumer Technology|Private Company|Generative AI|Content Generation|Researcher,Journalist|Internal Review,Public Criticism|Gender Bias,Racial Bias|Product Redesign
    P47|Consumer Technology|Private Company|Voice Assistant|Conversational Assistance|Academic|Research Publication,News Media|Safety|Product Redesign
    P48|Employment|Private Company|Search and Retrieval|Name Search|Journalist|News Media|Gender Bias,Exclusion|Model Update
    P49|Consumer Technology|Private Company|Generative AI|Content Generation|Journalist,Public Users|News Media,Public Criticism|Privacy,Gender-Based Abuse|Feature Restriction
    P50|Consumer Technology|Private Company|Generative AI|Content Generation|Journalist|News Media|Privacy,Gender-Based Abuse|
    P51|Consumer Technology|Private Company|Search and Retrieval|Search Ranking|Journalist,NGO,User|News Media,Public Campaign|Privacy,Gender-Based Abuse|Feature Restriction,Product Redesign
    P52|Social Media|Private Company|Content Moderation|Ad Screening|Journalist,Researcher,Legislator|News Media,Research Publication|Privacy,Gender-Based Abuse|Product Redesign,Legal Action
    P53|Social Media|Private Company|Generative AI|Content Generation|User,Journalist,Regulator|News Media,Public Campaign,Regulatory Investigation|Privacy,Gender-Based Abuse|Feature Restriction
    P54|Social Media||Generative AI|Content Generation|Journalist,NGO,User|News Media,Public Campaign|Privacy,Gender-Based Abuse,Safety|
    P55|Social Media||Generative AI|Content Generation|User,Advocate,Legislator|Public Campaign,Legislative Advocacy|Privacy,Gender-Based Abuse|
    P56|Social Media|Private Company|Content Moderation|Post Moderation|User|Formal Complaint|Exclusion,Health Information Access|Human Review,Model Update
    P57|Law Enforcement|Government|Risk Scoring|Violence Risk Assessment|NGO,Journalist,Advocate|Research Publication,News Media|Gender Bias,Safety,Accuracy|Model Update,Policy Change
    P58|Public Welfare|Government|Risk Scoring|Fraud Detection|NGO|Research Publication,Lawsuit|Discriminatory Targeting,Gender Bias|Model Update,Data Modification,Policy Change
    P59|Public Welfare|Government|Risk Scoring|Fraud Detection|Journalist,Legislator,User|News Media,Official Inquiry|Discriminatory Targeting,Financial Harm|Individual Redress
    P60|Public Welfare|Government|Automated Adjudication|Fraud Detection|User,Legal Advocate,Journalist|Lawsuit,News Media|Accuracy,Financial Harm|Human Review,System Withdrawal,Individual Redress
    P61|Employment|Private Company|Ranking|Work Scheduling|Union|Lawsuit|Discriminatory Targeting,Exclusion|System Withdrawal
    P62|Finance|Private Company|Credit Scoring|Credit Decisions|Regulator|Regulatory Investigation|Racial Bias,Discriminatory Targeting|Settlement,Commitment
    D01|Employment|Private Company|Ad Optimization|Ad Delivery|NGO|Formal Complaint|Gender Bias,Exclusion|Public Defense
    D02|Public Welfare|Government|Eligibility Assessment Tool|Eligibility Assessment|Academic,Journalist|News Media,Legislative Advocacy|Disability Bias,Exclusion|Public Defense,Commitment
    D03|Law Enforcement|Government|Facial Recognition|Person Identification|NGO,User|Lawsuit|Privacy,Accuracy|Public Defense
    D04|Public Welfare|Government|Data Matching|Eligibility Assessment|Researcher,Journalist|Research Publication,News Media,Information Request|Exclusion,Accountability|Public Defense
    D05|Criminal Justice|Government|Risk Scoring|Recidivism Assessment|Journalist,Academic|News Media,Research Publication|Racial Bias,Accuracy|No Action
    D06|Technology Services|Private Company|Facial Recognition|Person Identification|User,NGO,Regulator|Formal Complaint,Regulatory Investigation|Privacy|Documented Noncompliance
    D07|Child Welfare|Government|Risk Scoring|Child Welfare Screening|NGO,Researcher|Research Publication,Request for Comment|Discriminatory Targeting|No Action
    D08|Social Media|Private Company|Recommendation|Content Recommendation|NGO,User|Research Publication|User Control|Public Defense
    D09|Public Welfare|Government|Risk Scoring|Fraud Detection|Advocate,Journalist,Oversight Body|Public Criticism,Official Assessment|Discriminatory Targeting|Review or Testing,Public Defense
    D10|Transportation Security|Government|Facial Recognition|Identity Verification|Legislator|Open Letter|Privacy,User Control|Continued Deployment
    D11|Law Enforcement|Government|Facial Recognition|Person Identification|Legislator,NGO|Open Letter,Public Campaign|Privacy,Discriminatory Targeting|Continued Deployment
    D12|Child Welfare|Government|Risk Scoring|Child Welfare Screening|Journalist,User,Legal Advocate|News Media,Formal Complaint|Racial Bias,Disability Bias|Public Defense
    D13|Criminal Justice|Government|Risk Scoring|Recidivism Assessment|User,Legal Advocate|Lawsuit|Accountability|Policy Change
    D14|Law Enforcement|Government|Acoustic Detection|Gunshot Detection|Oversight Body|Official Audit|Accuracy,Accountability|Explicit Refusal
    D15|Employment|Private Company|Ad Optimization|Ad Delivery|NGO|Research Publication,Formal Complaint|Gender Bias,Exclusion|Public Defense
    D16|Social Media|Private Company|Ranking|Feed Ranking|User,Journalist|Social Media,News Media|Gender Bias,Exclusion|Public Defense
    D17|Public Welfare|Government|Risk Scoring|Fraud Detection|NGO|Research Publication|Discriminatory Targeting,Privacy|Explicit Refusal,Public Defense
    D18|Public Welfare|Government|Data Matching|Eligibility Assessment|NGO|Research Publication,Lawsuit|Exclusion,Discriminatory Targeting|Commitment
    D19|Employment|Private Company|Facial Recognition|Identity Verification|User,Union,Regulator|Lawsuit|Racial Bias,Exclusion|Settlement,Individual Redress
    D20|Law Enforcement|Government|Facial Recognition|Person Identification|NGO,Researcher,Journalist|Research Publication,News Media|Accuracy,Racial Bias,Accountability|Public Defense
    D21|Employment|Private Company|Applicant Screening|Hiring|User,Legal Advocate|Lawsuit|Racial Bias,Age Bias,Disability Bias,Exclusion|Public Defense
    D22|Law Enforcement|Government|Facial Recognition|Person Identification|NGO,Legislator|Open Letter,Public Campaign,Official Inquiry|Privacy,Discriminatory Targeting|Continued Deployment
    D23|Law Enforcement|Government|Predictive Policing|Police Surveillance|NGO,International Organization|Research Publication,Official Assessment|Privacy,Discriminatory Targeting|Public Defense
    D24|Healthcare|Private Company|Predictive Analytics|Coverage Assessment|User,Legal Advocate,Journalist|Lawsuit,News Media|Exclusion,Safety|Public Defense"""
    dimensions, profiles, comparisons = compare_profiles(cases, coding)
    return comparisons, dimensions, profiles


@app.cell
def _(comparisons, mo, pd, profiles):
    eligible=comparisons[(comparisons["Dimensions scored"]==7)&(comparisons["Response comparison"]!="Unknown")].copy()
    strong=eligible[eligible.Similarity>=.50]
    discordant=strong[strong["Different status"]]
    distinct=len(set(discordant["Case A"])|set(discordant["Case B"]))
    _pair_counts=pd.crosstab(strong["Different status"].map({True:"Different status",False:"Same status"}),strong["Response comparison"]).reindex(columns=["Identical","Partly overlapping","Disjoint"],fill_value=0)
    sensitivity=pd.DataFrame([{"Minimum similarity":cut,"All eligible pairs above cutoff":len(eligible[eligible.Similarity>=cut]),"Different status":int((eligible["Different status"]&(eligible.Similarity>=cut)).sum()),"Different status and disjoint responses":int((eligible["Different status"]&(eligible.Similarity>=cut)&eligible["Response comparison"].eq("Disjoint")).sum())} for cut in [.50,.60,.70,.75,.80,.85,.90]])
    mo.vstack([mo.md(f"""## Which similar cases had different outcomes?

    **{len(profiles)} records produce {len(comparisons):,} unordered pairs.** Each pair appears once. **{len(eligible):,}** pairs have seven observable dimensions and a documented owner response on both sides. At the exploratory threshold of **0.50**, **{len(strong)}** pairs qualify. **{len(discordant)}** have different master change statuses, involving **{distinct} distinct records**. Of those pairs, **{int(discordant["Response comparison"].eq("Disjoint").sum())}** also have no response label in common. A single case can contribute to several pairs.

    The table distinguishes identical response sets, partially overlapping sets, and disjoint sets. Two cases can have the same master status even when one organization withdrew a system and the other changed a policy. When only the regulator or intermediary acted, an unknown owner response is kept separate from documented inaction.
    """),mo.ui.table(_pair_counts.reset_index().rename(columns={"Different status":"Status comparison"}),selection=None),mo.md("### Sensitivity to the match threshold"),mo.ui.table(sensitivity,selection=None)])
    return (eligible,)


@app.cell
def _(dimensions, eligible, pd, profiles):
    _lookup = profiles.set_index("Case ID")
    _pairs = eligible[eligible["Different status"] & eligible.Similarity.ge(0.50)]
    _rows, _details = [], []
    for _, _pair in _pairs.iterrows():
        _changed, _other = _pair["Case A"], _pair["Case B"]
        if _lookup.at[_changed,"Change Status"] != "Changed":
            _changed, _other = _other, _changed
        _key = f"{_changed} / {_other}"
        _diffs = []
        for _dim in dimensions:
            _a = set(_lookup.at[_changed,_dim].split(","))
            _b = set(_lookup.at[_other,_dim].split(","))
            if _a == _b:
                continue
            _diffs.append({"Pair":_key, "Dimension":_dim,
                           "Changed case only":", ".join(sorted(_a-_b)) or "None",
                           "No Meaningful Change case only":", ".join(sorted(_b-_a)) or "None",
                           "Shared tags":", ".join(sorted(_a&_b)) or "None",
                           "Unmatched tags":len(_a ^ _b)})
        _details.extend(_diffs)
        _rows.append({"Pair":_key,"Unmatched tags":sum(x["Unmatched tags"] for x in _diffs),
                      "Differing dimensions":len(_diffs),"Similarity":_pair.Similarity,
                      "Changed case":_lookup.at[_changed,"Case Title"].strip(),
                      "No Meaningful Change case":_lookup.at[_other,"Case Title"].strip(),
                      "Which dimensions differ":", ".join(x["Dimension"] for x in _diffs) or "None",
                      "Changed response":_lookup.at[_changed,"Response Type"],
                      "No Meaningful Change response":_lookup.at[_other,"Response Type"]})
    ranked_pairs = pd.DataFrame(_rows).sort_values(
        ["Unmatched tags","Differing dimensions","Similarity","Pair"],ascending=[True,True,False,True]).reset_index(drop=True)
    ranked_pairs.insert(0,"Rank",ranked_pairs["Unmatched tags"].rank(method="min").astype(int))
    tag_details = ranked_pairs[["Rank","Pair"]].merge(pd.DataFrame(_details),on="Pair",validate="one_to_many")
    return ranked_pairs, tag_details


@app.cell
def _(mo, ranked_pairs):
    order_by = mo.ui.dropdown(options=["Individual unmatched tags","Differing dimensions"],value="Individual unmatched tags",label="Rank pairs by")
    mo.vstack([mo.md(f"""## Which tags differ in the {len(ranked_pairs)} cross-status pairs?

    The ranking starts with the fewest individual tag differences across the seven matching dimensions. A tag appearing on only one side counts once. For example, replacing an NGO tag with a Journalist tag counts as two unmatched tags in one dimension. Adding Journalist while retaining NGO counts as one unmatched tag. Shared tags add zero. Cases with the same count share a rank. Status selects the pairs and response types are shown for context; neither enters the difference count.
    """),order_by])
    return (order_by,)


@app.cell
def _(mo, order_by, ranked_pairs):
    _ranked=ranked_pairs.copy()
    if order_by.value=="Differing dimensions":
        _ranked=_ranked.sort_values(["Differing dimensions","Unmatched tags","Similarity","Pair"],ascending=[True,True,False,True])
        _ranked["Rank"]=_ranked["Differing dimensions"].rank(method="min").astype(int)
    pair_choice=mo.ui.dropdown(options=_ranked.Pair.tolist(),value=_ranked.Pair.iloc[0],label="Inspect both sides of a pair")
    mo.vstack([mo.ui.table(_ranked.round({"Similarity":3}),selection=None,page_size=10),pair_choice])
    return (pair_choice,)


@app.cell
def _(mo, pair_choice, ranked_pairs, tag_details):
    _current=ranked_pairs.set_index("Pair").loc[pair_choice.value]
    _details=tag_details[tag_details.Pair.eq(pair_choice.value)]
    mo.vstack([mo.md(f"**Changed:** {_current['Changed case']}  \n**No Meaningful Change:** {_current['No Meaningful Change case']}"),
               mo.ui.table(_details.drop(columns=["Rank","Pair"]),selection=None),
               mo.accordion({"Specific differences for all ranked pairs":mo.ui.table(tag_details,selection=None,page_size=15)})])
    return


@app.cell
def _(mo):
    case_filter=mo.ui.dropdown(options=["Different status and different response","Different status regardless of response","Same status and different response","Same status and identical response","All eligible pairs"],value="Different status and different response",label="Show pairs")
    min_score=mo.ui.slider(start=0,stop=1,step=.01,value=.50,label="Minimum seven-dimension similarity",show_value=True)
    mo.vstack([mo.md("### Inspect the matches"),mo.hstack([case_filter,min_score])])
    return case_filter, min_score


@app.cell
def _(case_filter, dimensions, eligible, min_score, mo):
    _p=eligible[eligible.Similarity.ge(min_score.value)]
    _diff=_p["Response comparison"].ne("Identical")
    _mask={"Different status and different response":_p["Different status"]&_diff,"Different status regardless of response":_p["Different status"],"Same status and different response":~_p["Different status"]&_diff,"Same status and identical response":~_p["Different status"]&~_diff,"All eligible pairs":_p.Similarity.ge(0)}
    _p=_p[_mask[case_filter.value]]
    mo.vstack([mo.md(f"**{len(_p)} pairs** meet the selected conditions."),mo.ui.table(_p[["Case A","Title A","Case B","Title B","Similarity","Status A","Status B","Response A","Response B","Response comparison"]+dimensions].round(3),selection=None,page_size=8)])
    return


@app.cell
def _(dimensions, eligible, mo, pd, profiles):
    _cases=profiles.set_index("Case ID")
    examples=[
        ("PAI-013","DAI-003","Police facial recognition","Both involved civil-rights litigation about police identification. Detroit agreed to corroboration requirements, training and oversight after a wrongful arrest. The UK challenge was dismissed and police defended continued deployment. A negotiated, enforceable policing procedure is one explanation to investigate. The court, jurisdiction and scope of the challenge also differed."),
        ("PAI-031","DAI-014","Gunshot detection","Both records concern public oversight of ShotSpotter performance. Chicago ended deployment after political debate and contract extensions. The NYPD rejected an evaluation requirement before renewal. Procurement authority and the particular decision under review may explain the divergence. The Chicago record does not establish the same original demand."),
        ("PAI-058","DAI-017","Welfare fraud detection","Both concern government risk scoring and NGO scrutiny. The French record adds litigation and documents a revised model, changes to input variables and governance changes. Denmark's agency defended the system and declined a collaborative audit. The route available to compel a response is worth investigating. A redesign can proceed while litigation is pending."),
        ("PAI-019","DAI-012","Child-welfare screening","Both public agencies faced news coverage of fairness concerns. Oregon retired its tool during a previously planned workflow transition. Allegheny County defended human-supervised screening. Existing reform plans are a competing explanation even when cases match on technology and publicity."),
        ("PAI-018","PAI-032","Same status, different remedy","Both policing records are Changed. Los Angeles ended its PredPol deployment and cited budget pressures. Santa Cruz enacted a municipal prohibition after earlier nonuse. The local power exercised and the sequence of nonuse, advocacy and policy adoption explain why withdrawal and a future-use ban are different outcomes."),
        ("DAI-001","DAI-015","Same status and response check","Dutch and French complaints concerned the same company's job-ad delivery and an overlapping advocacy campaign. Both records document a company defense. The two records provide a coding consistency check; their shared origins limit independence.")
    ]
    lookup=eligible.set_index(["Case A","Case B"])
    records=[]
    for a,b,topic,note in examples:
        row=lookup.loc[(a,b)]
        records.append({"Comparison":topic,"A":a,"B":b,"Similarity":round(row.Similarity,3),"Status A":row["Status A"],"Status B":row["Status B"],"Response A":row["Response A"],"Response B":row["Response B"],"Exactly shared dimensions":", ".join(x for x in dimensions if row[x]==1),"Partly shared or different":", ".join(x for x in dimensions if row[x]<1),"What the records suggest":note,"Evidence A":_cases.loc[a,"Organizational Response"],"Evidence B":_cases.loc[b,"Organizational Response"],"Source A":_cases.loc[a,"Primary Source"],"Source B":_cases.loc[b,"Primary Source"]})
    examples_table=pd.DataFrame(records)
    mo.vstack([mo.md("""## What might account for the differences?

    **A nearly identical case profile can precede different decisions.** Detroit and the UK facial-recognition challenge match on public-sector policing, technology, application, critic types and litigation channel. One ended in enforceable safeguards and the other in a dismissed challenge. Those seven descriptors capture the context well, but they do not encode what a decision-maker had authority to grant.

    **French and Danish welfare scoring provide a more focused channel comparison.** NGO criticism, government responsibility and the fraud-detection task are shared. Litigation appears in the French record alongside redesign. Denmark's agency explicitly declined external audit access. This makes escalation and access to decision-makers plausible factors for closer study. The records do not establish litigation as the cause.

    **Response type captures variation within a change status.** Both the Los Angeles withdrawal and the Santa Cruz ordinance qualify as Changed. Their practical implications differ: ending a deployment and prohibiting future use are separate decisions. The master status never supplies the response code.
    """),mo.ui.table(examples_table,selection=None,page_size=6)])
    return


@app.cell
def _(dimensions, eligible, mo, pd):
    # Screen on the OTHER six dimensions before examining the candidate factor.
    summaries=[]
    for factor in dimensions:
        other=[f for f in dimensions if f!=factor]
        comparable=eligible[eligible[other].mean(axis=1)>=.50]
        for exact,part in comparable.groupby(comparable[factor].eq(1)):
            summaries.append({"Factor examined":factor,"Factor values":"Exactly shared" if exact else "Partly shared or different","Pairs":len(part),"Distinct cases":len(set(part["Case A"])|set(part["Case B"])),"Pairs with different status":int(part["Different status"].sum()),"Share with different status":round(part["Different status"].mean(),3),"Pairs with different response sets":int(part["Response comparison"].ne("Identical").sum())})
    factor_summary=pd.DataFrame(summaries)
    _channel=factor_summary[factor_summary["Factor examined"].eq("Criticism Channel")].set_index("Factor values")
    _same=_channel.loc["Exactly shared"]
    _different=_channel.loc["Partly shared or different"]
    mo.vstack([mo.md(f"""### Compare one factor while holding the others similar

    For each row, the other six dimensions average at least **0.50**. Compare pairs that share the focal factor exactly with pairs that differ on it. The numerator counts pairs with different outcomes; the denominator is the number of pairs in that row. Pairs can share cases and this database was assembled by change status. For criticism channel, **{_different["Pairs with different status"]} of {_different["Pairs"]}** pairs with partly shared or different channels have different statuses, versus **{_same["Pairs with different status"]} of {_same["Pairs"]}** pairs with identical channels. The groups differ in composition and reuse cases, so these proportions cannot isolate the effect of the channel. The French and Danish welfare cases identify a specific channel difference to investigate through primary records. These descriptive counts help select comparisons for investigation. They cannot estimate causal effects or the probability of change in the wider population.
    """),mo.ui.table(factor_summary,selection=None,page_size=14)])
    return


@app.cell
def _(dimensions, mo, profiles):
    _fields=["Case ID","Case Title"]+dimensions+["Change Status","Response Type","AI System / Technology","Original Problem","Organization(s)","Initiating Actor(s)","Trigger / Intervention","Organizational Response","What Changed","Limitations","Primary Source","Additional / Follow-up Sources"]
    mo.vstack([mo.md("""## Coding decisions and evidence

    Each row below includes the source fields behind the assigned codes. Sector describes the setting of use. Organization type identifies the deployer for a local deployment decision or the supplier for a vendor design decision. Technology describes the system; application describes its task. The critic and channel fields describe the actors who raised the critique and how it traveled. Multiple documented labels within one dimension share that dimension's weight.

    University, union, legislator and other labels extend the examples where appropriate. Public Users means the wider public participating in a critique; User refers to affected users or users acting directly. Academic is used when academic affiliation is documented, and Researcher when a research role is clearer than institutional affiliation. Critic types are blank for internal-only discoveries without a documented public critic. A nationwide law covering multiple services has no single identifiable operator. In the app-store case the distributor removed third-party apps; the record does not document a generator developer's own response.

    No Action refers to documented unchanged local practice or a documented lack of reply by the observation cutoff. Public Defense, Explicit Refusal, Continued Deployment, Commitment, Review or Testing, Settlement and Individual Redress preserve observable distinctions. A commitment or experiment alone does not receive Model Update. Response sets can have more than one code. An empty response is unestablished and is excluded from the outcome comparisons. Coding is an initial review of the attached records; the citations and limitations support a second review.
    """),mo.ui.table(profiles[_fields],selection=None,page_size=8)])
    return



@app.cell
def _(cases, mo):
    mo.md("""
    ## Semantic similarity of cases

    Each case is encoded with a sentence-transformers model from five text fields: **Case Title**, **Trigger / Intervention**, **Domain**, **Country / Region**, and **Initiating Actor(s)**. The cosine similarity between two cases' embeddings rates how alike they are across all five fields together, in one number. The recorded outcome (Change vs. No Meaningful Change) is shown for context but is withheld from the similarity score. The model weights are downloaded on first use.
    """)
    return


@app.cell
def _(mo):
    mo.md("### Embeddings and cosine similarity")
    model_name = mo.ui.dropdown(options=["all-MiniLM-L6-v2", "all-mpnet-base-v2", "paraphrase-multilingual-MiniLM-L12-v2"], value="all-MiniLM-L6-v2", label="Embedding model")
    model_name


@app.cell
def _(cases, model_name, pd):
    from sentence_transformers import SentenceTransformer
    embed_fields = ["Case Title", "Trigger / Intervention", "Domain", "Country / Region", "Initiating Actor(s)"]
    model = SentenceTransformer(model_name.value)
    texts = cases[embed_fields].apply(lambda row: " | ".join(str(x).strip() for x in row if str(x).strip()), axis=1)
    texts = [t or "(unspecified)" for t in texts]
    embeddings = model.encode(texts, normalize_embeddings=True, show_progress_bar=False)
    return embed_fields, embeddings, texts


@app.cell
def _(cases, embeddings, pd):
    sim_matrix = embeddings @ embeddings.T
    ids = cases["Case ID"].tolist()
    titles = cases["Case Title"].tolist()
    _groups = cases["Group"].tolist()
    pairs = []
    for i in range(len(ids)):
        for j in range(i + 1, len(ids)):
            pairs.append({"Case A": ids[i], "Case B": ids[j], "Title A": titles[i], "Title B": titles[j],
                         "Similarity": float(sim_matrix[i, j]), "Status A": _groups[i], "Status B": _groups[j],
                         "Different status": _groups[i] != _groups[j]})
    sim_pairs = pd.DataFrame(pairs).sort_values(["Similarity", "Case A", "Case B"], ascending=[False, True, True]).reset_index(drop=True)
    return sim_pairs, sim_matrix


@app.cell
def _(mo, sim_pairs):
    min_sim = mo.ui.slider(start=0, stop=1, step=0.01, value=0.5, label="Minimum cosine similarity", show_value=True)
    status_filter = mo.ui.dropdown(options=["All pairs", "Different status", "Same status"], value="All pairs", label="Filter by status")
    mo.vstack([mo.md(f"### Most semantically similar case pairs ({len(sim_pairs):,} unordered pairs total)"), mo.hstack([min_sim, status_filter])])
    return min_sim, status_filter


@app.cell
def _(min_sim, mo, sim_pairs, status_filter):
    _p = sim_pairs[sim_pairs.Similarity.ge(min_sim.value)]
    mask = {"All pairs": _p.Similarity.ge(0), "Different status": _p["Different status"], "Same status": ~_p["Different status"]}
    _p = _p[mask[status_filter.value]]
    mo.vstack([mo.md(f"**{len(_p):,} pairs** meet the selected conditions."),
               mo.ui.table(_p[["Case A", "Title A", "Case B", "Title B", "Similarity", "Status A", "Status B", "Different status"]].round(3), selection=None, page_size=8)])
    return


@app.cell
def _():
    return


@app.cell
def _():
    return


@app.cell
def _():
    return


@app.cell
def _():
    return


@app.cell
def _():
    return


@app.cell
def _():
    return


if __name__ == "__main__":
    app.run()
