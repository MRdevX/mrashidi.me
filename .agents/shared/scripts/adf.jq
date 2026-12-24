# Flatten Atlassian Document Format (ADF) to readable plain text.
def adf2text:
  def walk:
    def kids(sep): (.content // []) | map(walk) | join(sep);
    def kids: kids("");
    def trimmed: gsub("\n+$";"");
    if type == "object" then
      if .type == "text" then (.text // "")
      elif .type == "hardBreak" then "\n"
      elif .type == "paragraph" then kids + "\n\n"
      elif .type == "heading" then ("#" * (.attrs.level // 1)) + " " + kids + "\n\n"
      elif .type == "bulletList" or .type == "orderedList" then kids + "\n"
      elif .type == "listItem" then "- " + (kids | trimmed) + "\n"
      elif .type == "codeBlock" then "```\n" + kids + "\n```\n\n"
      elif .type == "blockquote" then "> " + (kids | trimmed) + "\n\n"
      elif .type == "rule" then "---\n\n"
      elif .type == "media" then "[image: " + (.attrs.alt // .attrs.id // "attachment") + "]\n\n"
      elif .type == "mention" then (.attrs.text // .attrs.id // "someone") | (if startswith("@") then . else "@" + . end)
      elif .type == "inlineCard" or .type == "blockCard" then "<" + (.attrs.url // "link") + ">"
      elif .type == "emoji" then (.attrs.text // .attrs.shortName // "")
      elif .type == "status" then "[" + (.attrs.text // "") + "]"
      elif .type == "date" then (.attrs.timestamp // "")
      elif .type == "table" then kids + "\n"
      elif .type == "tableRow" then "| " + kids(" | ") + " |\n"
      elif .type == "tableCell" or .type == "tableHeader" then kids(" ") | gsub("\n+";" ") | gsub("^ +| +$";"")
      elif .type == "panel" then "[" + ((.attrs.panelType // "note") | ascii_upcase) + "] " + (kids | trimmed) + "\n\n"
      elif .type == "expand" or .type == "nestedExpand" then "<details: " + (.attrs.title // "") + ">\n" + kids + "</details>\n\n"
      else kids
      end
    elif type == "array" then map(walk) | join("")
    elif type == "string" then .
    else "" end;
  if . == null then "" else (walk | gsub("\n{3,}";"\n\n") | gsub("^\\s+|\\s+$";"")) end;
